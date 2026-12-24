#!/usr/bin/env bash
# Runs every check and prints only what fails (plus a one-line summary).
#   bash tools/check.sh          everything
#   bash tools/check.sh --fast   skip the browser scenes
cd "$(dirname "$0")/.." || exit 1
fail=0
out=$(mktemp)

if node --test "tests/sim/*.test.js" >"$out" 2>&1; then
  echo "ok   sim tests ($(grep -m1 '^# pass' "$out" | cut -d' ' -f3) passed)"
else
  echo "FAIL sim tests"; grep -E '^not ok|^# Subtest|error:|expected|actual' "$out" | grep -B1 -A3 'not ok' | head -60; fail=1
fi

if ! node tools/bake-atlas.js --check; then fail=1; fi
if ! node tools/stamp.js --check; then fail=1; fi

# Files stay small (about 300 lines) so a step only reads what it needs.
long=$(find . -name '*.js' -not -path './demo/*' -not -path './node_modules/*' -exec wc -l {} + |
  awk '$2 != "total" && $1 > 350 {print "  " $2 " (" $1 " lines)"}')
if [ -n "$long" ]; then echo "FAIL files over 350 lines:"; echo "$long"; fail=1; fi

if [ "$1" != "--fast" ]; then
  # three groups side by side, each with its own server and browser; each takes the next scene nobody has yet, the slowest first
  slow="machines machines2 raillines buildings seasons banklook snow weather sunlight wildlife"
  all="$slow $(ls tests/scenes/*.js | xargs -n1 basename -s .js | grep -vxF "$(tr ' ' '\n' <<<"$slow")")"
  queue=$(mktemp -d); pids=(); logs=()
  for g in 0 1 2; do
    log=$(mktemp); logs+=("$log")
    SHOT_QUEUE="$queue" SHOT_PORT=$((8765 + g)) node tools/shot.js $all >"$log" 2>&1 &
    pids+=($!)
  done
  ran=0
  for g in 0 1 2; do wait "${pids[$g]}" || fail=1; cat "${logs[$g]}"; ran=$((ran + $(grep -cE '^(ok  |FAIL) scene ' "${logs[$g]}"))); rm -f "${logs[$g]}"; done
  want=$(ls tests/scenes/*.js | wc -l); if [ "$ran" != "$want" ]; then echo "FAIL $ran of $want scenes ran"; fail=1; fi
  rm -rf "$queue"
fi

rm -f "$out"
if [ $fail = 0 ]; then echo "ALL CHECKS PASSED"; else echo "CHECKS FAILED"; exit 1; fi
