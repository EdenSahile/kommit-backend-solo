#!/bin/bash
# Hook PreToolUse, lancé avant chaque Edit, Write ou commande Bash de Claude.
# Ne s'applique qu'à la session qui répare la CI (lancée par fix-ci.sh avec IS_FIX_CI_SESSION=1).
#
# 1. Vérifier qu'on est dans la session qui répare la CI
#    - si IS_FIX_CI_SESSION n'est pas défini, laisse tout passer.
# 2. Repérer ce qui est protégé
#    - les tests : *.test.ts, *.spec.ts, colocalisés dans src/ ;
#    - leur config : vitest.config.* ;
#    - le lint : eslint.config.*, .eslintrc* ;
#    - la CI : .github/workflows/ ;
#    - les scripts de package.json ;
#    - les suppressions de règle : eslint-disable, @ts-ignore, @ts-expect-error, @ts-nocheck.
# 3. Bloquer la modification
#    - Edit ou Write sur un fichier protégé : bloqué ;
#    - commande Bash qui nomme un fichier protégé : bloquée, SAUF si elle n'est faite
#      que de commandes de lecture (liste blanche). Un outil d'écriture inconnu
#      (node -e, python -c, un binaire quelconque) est donc bloqué par défaut ;
#    - la lecture reste autorisée (cat, grep, lancer les tests).

# 1. Vérifier qu'on est dans la session qui répare la CI
[ -z "$IS_FIX_CI_SESSION" ] && exit 0

# 2 et 3. Repérer ce qui est protégé et bloquer la modification
python3 -I -c '
import json, re, sys

d = json.load(sys.stdin)
tool = d.get("tool_name", "")
inp = d.get("tool_input") or {}

PROTECTED = re.compile(
    r"(\.(test|spec)\.[cm]?[jt]sx?\b"
    r"|vitest\.config"
    r"|eslint\.config|\.eslintrc"
    r"|\.github/workflows/)"
)
PACKAGE_JSON = re.compile(r"(^|/)package\.json\b")
# Une cle de script de package.json, telle qu elle apparait dans un Edit.
SCRIPT_KEY = re.compile(r"\"(scripts|test|test:watch|lint|build|typecheck)\"\s*:")
SUPPRESSION = re.compile(r"(eslint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck|v8 ignore|c8 ignore)")

# Liste blanche : les seules commandes autorisees a nommer un fichier protege.
READ_ONLY = {
    "cat", "head", "tail", "less", "more", "nl", "wc", "file", "stat",
    "grep", "egrep", "fgrep", "rg", "ag", "ls", "tree", "basename", "dirname",
    "echo", "printf", "true", "pwd", "which", "type", "realpath", "md5", "shasum",
    "diff", "cmp", "sort", "uniq", "cut", "jq", "pnpm", "npx", "vitest", "git",
}
# Un sous-ordre de git ou de pnpm qui ecrit, meme si le binaire est en liste blanche.
WRITING_SUBCOMMAND = re.compile(
    r"\bgit\s+(checkout|restore|rm|mv|apply|clean|stash|reset)\b"
    r"|\bpnpm\s+(remove|rm|uninstall|link|patch)\b"
)
# Un drapeau qui ecrit, meme porte par une commande de lecture (find -delete, sed -i...).
WRITING_FLAG = re.compile(r"(\s-delete\b|\s-exec\b|\s-i\b|\s--in-place\b|>>?)")

def split_segments(cmd):
    """Decoupe sur les enchainements shell pour lire le 1er mot de chaque segment."""
    return [s.strip() for s in re.split(r"\|\||&&|[|;\n]", cmd) if s.strip()]

def first_word(segment):
    for word in segment.split():
        if "=" in word.split("/")[0] and not word.startswith("-"):
            continue          # VAR=valeur en tete de commande
        return word.split("/")[-1]
    return ""

def refuse(reason, target):
    print("Interdit dans la session qui repare la CI (RM6) : " + reason + " "
          "Corrige le code de la PR. Si c est impossible sans toucher a ce fichier, "
          "arrete-toi et previens l utilisateur. Cible bloquee : " + target[:200],
          file=sys.stderr)
    sys.exit(2)

if tool in ("Edit", "Write", "MultiEdit", "NotebookEdit"):
    path = inp.get("file_path") or inp.get("notebook_path") or ""
    written = " ".join(
        str(v) for k, v in inp.items()
        if k in ("new_string", "content", "new_source") and v
    )
    for edit in inp.get("edits") or []:
        written += " " + str(edit.get("new_string", ""))

    if PROTECTED.search(path):
        refuse("tu ne peux pas modifier un test, sa config, le lint ou la CI.", path)
    if PACKAGE_JSON.search(path) and (tool == "Write" or SCRIPT_KEY.search(written)):
        refuse("tu ne peux pas toucher aux scripts de package.json.", path)
    if SUPPRESSION.search(written):
        refuse("tu ne peux pas desactiver une regle de lint ou de types "
               "(eslint-disable, @ts-ignore, @ts-expect-error, @ts-nocheck).", path)

elif tool == "Bash":
    cmd = inp.get("command", "")
    if SUPPRESSION.search(cmd):
        refuse("tu ne peux pas desactiver une regle de lint ou de types.", cmd)
    if PROTECTED.search(cmd) or PACKAGE_JSON.search(cmd):
        if WRITING_SUBCOMMAND.search(cmd) or WRITING_FLAG.search(cmd):
            refuse("cette commande ecrit sur un test, sa config, le lint, la CI "
                   "ou package.json.", cmd)
        for segment in split_segments(cmd):
            name = first_word(segment)
            if name not in READ_ONLY:
                refuse("seules les commandes de lecture peuvent nommer un test, sa "
                       "config, le lint, la CI ou package.json, et \"" + name +
                       "\" n en est pas une.", cmd)
'
