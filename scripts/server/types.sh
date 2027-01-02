#!/usr/bin/env bash
# The whole app's types, in about fifteen seconds: TypeScript 7 (the compiler rewritten in Go), kept beside the project and not in it. The project's own
# package stays where it is, since the linter still needs the older compiler's API (node_modules/next/dist/docs, api-reference/config/eslint.md).
#
#   bash scripts/server/types.sh            # exit 1 when something's wrong
#   bash scripts/server/types.sh --have     # exit 0 when this machine has it
#
# To put it on a machine, once:  mkdir -p ~/.gys/ts7 && cd ~/.gys/ts7 && npm init -y && npm install typescript@7
tsc="${TS7:-$HOME/.gys/ts7}/node_modules/typescript/bin/tsc"
[ -f "$tsc" ] || { [ "${1:-}" = --have ] || echo "no TypeScript 7 in ${TS7:-$HOME/.gys/ts7}: how to put it there is at the top of this file"; exit 2; }
[ "${1:-}" = --have ] && exit 0
start=$(date +%s); said=$(node "$tsc" --noEmit -p . --incremental false 2>&1); code=$?
[ $code = 0 ] && { echo "types clean, $(( $(date +%s) - start )) s"; exit 0; }
echo "$said" | grep -E "error" | head -30 | cut -c1-320; echo "the types are wrong: $(echo "$said" | grep -c "error TS"), $(( $(date +%s) - start )) s"; exit 1
