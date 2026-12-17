#!/bin/bash
# Hook PostToolUse (async), lancé après chaque `gh pr create` et chaque `git push` de Claude.
#
# 1. Identifier la PR concernée
#    - `gh pr create` : lit l'URL de la PR dans ce que la commande a affiché ;
#    - `git push` : cherche la PR ouverte de la branche courante, et s'arrête s'il n'y en a pas ;
#    - vérifie que cette PR est bien dans le repo du dossier courant ;
#    - pose un verrou, pour qu'une seule surveillance tourne par PR ;
#    - retrouve l'adresse de la session Claude à l'origine (session initiale).
# 2. Surveiller le résultat de la CI
#    - attend le run lancé sur le commit de tête, pas un run plus ancien déjà vert ;
#    - si la CI est verte, s'arrête là ;
#    - si la CI est rouge, passe à l'étape 3.
# 3. Lancer la correction
#    - ouvre une fenêtre Terminal ;
#    - y lance un /goal qui fait repasser la PR au vert ;
#    - à la fin, le goal envoie son compte rendu à la session initiale.
LOG="/tmp/fix-ci.log"
exec >> "$LOG" 2>&1
# Les commandes de la session de correction ne doivent pas relancer le hook.
[ -n "$IS_FIX_CI_SESSION" ] && exit 0

# 1. Identifier la PR concernée
read -r kind url repo cwd < <(python3 -I -c '
import json,sys,re
d=json.load(sys.stdin)
cmd=(d.get("tool_input") or {}).get("command","")
r=d.get("tool_response");s=r.get("stdout","") if isinstance(r,dict) else str(r)
m=re.search(r"https://github\.com/([^/\s]+/[^/\s]+)/pull/\d+",s)
# `gh pr create` ne compte que si une URL de PR a vraiment ete affichee : le texte
# de la commande inclut les heredocs, donc un message de commit qui cite la commande
# suffirait sinon a faire passer un `git push` pour une creation de PR.
kind="create" if ("gh pr create" in cmd and m) else ("push" if re.search(r"\bgit\s+push\b",cmd) else "no")
print(kind, m.group(0) if m else "-", m.group(1) if m else "-", d.get("cwd","-"))')
[ "$kind" = no ] && exit 0
cd "$cwd" || exit 1

# Un `git push` n affiche aucune URL : la PR se retrouve par la branche courante.
# Pas de PR ouverte (branche neuve, push sur dev) : il n y a rien à surveiller.
if [ "$kind" = push ]; then
  url=$(gh pr view --json url,state -q 'select(.state=="OPEN") | .url' 2>/dev/null)
  if [ -z "$url" ]; then exit 0; fi
  repo=$(echo "$url" | sed -E 's#https://github\.com/([^/]+/[^/]+)/pull/.*#\1#')
fi
n=${url##*/}
echo "$(date '+%H:%M:%S') hook déclenché : $kind sur $repo#$n"
[ "$url" != - ] || exit 0

# Le repo se lit dans l'URL de la PR, jamais dans le dossier courant : une PR ouverte
# depuis une session ouverte ailleurs se cherchait sinon dans le mauvais repo, et
# `gh pr checks` en erreur passait pour une CI rouge.
local_repo=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null)
if [ "$local_repo" != "$repo" ]; then
  echo "$(date '+%H:%M:%S') PR $repo#$n ouverte depuis $local_repo : la correction se fait dans le repo de la PR, rien lancé ici"
  exit 0
fi
if ! gh pr view "$n" --repo "$repo" --json number > /dev/null 2>&1; then
  echo "$(date '+%H:%M:%S') PR $repo#$n introuvable, rien lancé"
  exit 0
fi

# `mkdir` échoue si le dossier existe déjà, et cet échec est atomique : 2 pushes rapprochés
# ne peuvent pas ouvrir 2 surveillances, donc 2 fenêtres de correction, pour la même PR.
lock="/tmp/fix-ci-$(echo "$repo" | tr / -)-$n.lock"
if ! mkdir "$lock" 2>/dev/null; then
  echo "$(date '+%H:%M:%S') surveillance déjà en cours pour $repo#$n, rien lancé"
  exit 0
fi
trap 'rmdir "$lock" 2>/dev/null' EXIT

# Le hook est lancé par le process `claude` de la session initiale : on remonte ses process
# parents jusqu'à celui qui a une socket dans /tmp/cc-socks/ (son adresse pour les messages).
pid=$$; sock=""
while [ "$pid" -gt 1 ]; do
  [ -S "/tmp/cc-socks/$pid.sock" ] && { sock="uds:/tmp/cc-socks/$pid.sock"; break; }
  pid=$(ps -o ppid= -p "$pid" | tr -d ' ')
done
echo "$(date '+%H:%M:%S') session initiale : ${sock:-introuvable}"

# 2. Surveiller le résultat de la CI
# Cette attente dure 1 à 3 minutes. Elle ne bloque pas la session Claude, parce que
# le hook tourne en arrière-plan (`"async": true` dans settings.json).
# Le run est cherché sur le commit de tête : sur une PR déjà ouverte, un run plus ancien
# existe, souvent vert, et le lire ferait conclure à tort que la CI va bien.
sha=$(git rev-parse HEAD 2>/dev/null)
run_id=""
for i in $(seq 1 36); do
  run_id=$(gh run list --repo "$repo" --commit "$sha" --limit 1 --json databaseId -q '.[0].databaseId' 2>/dev/null)
  [ -n "$run_id" ] && break
  sleep 5
done
if [ -z "$run_id" ]; then
  echo "$(date '+%H:%M:%S') aucun run de CI sur ${sha:0:7} après 3 minutes, rien lancé"
  exit 0
fi
if gh run watch "$run_id" --repo "$repo" --exit-status --interval 10 > /dev/null 2>&1; then
  echo "$(date '+%H:%M:%S') PR $repo#$n verte sur ${sha:0:7}, rien à faire"
  exit 0
fi

# 3. Lancer la correction
echo "$(date '+%H:%M:%S') PR $repo#$n rouge sur ${sha:0:7}, ouverture de la fenêtre du goal"
launcher=$(mktemp -t kom13-goal).sh
cat > "$launcher" <<LAUNCH
cd "$cwd"
export IS_FIX_CI_SESSION=1
unset CLAUDE_CODE_CHILD_SESSION
claude --permission-mode bypassPermissions "/goal Consigne (worker) : actuellement, la CI de la PR #$n est rouge. Fais-la passer au vert. Tu as le droit de commit et push sur la branche de la PR, jamais sur dev. Tu ne merges pas la PR. Lance \\\`date\\\` au début et après chaque push. À la fin, que la CI soit verte ou que tu t'arrêtes, envoie avec SendMessage à la session $sock un compte rendu : pour chaque échec, la cause trouvée et la correction poussée. Preuve de fin (évaluateur) : le goal est atteint quand la sortie de \\\`gh pr checks $n --repo $repo\\\`, lancée après le dernier push, montre tous les checks en pass, et que le compte rendu a été envoyé avec SendMessage à $sock. Il s'arrête aussi après 3 tours sans vert, ou quand la sortie de \\\`date\\\` montre 15 minutes écoulées depuis le début."
LAUNCH
# `do script` est le verbe de Terminal.app : il ouvre une fenêtre neuve et y lance la commande.
# Le script AppleScript arrive par stdin (`osascript -`) et reçoit le chemin en argument, pour
# n'avoir à imbriquer ni guillemets shell ni guillemets AppleScript.
if osascript - "$launcher" > /dev/null <<'APPLESCRIPT'
on run argv
  tell application "Terminal"
    activate
    do script ("bash " & quoted form of (item 1 of argv))
  end tell
end run
APPLESCRIPT
then
  echo "$(date '+%H:%M:%S') fenêtre ouverte"
else
  echo "$(date '+%H:%M:%S') échec de l'ouverture de la fenêtre Terminal, correction non lancée"
fi
