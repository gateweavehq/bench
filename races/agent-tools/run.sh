#!/usr/bin/env bash
# run.sh <model> <price in> <price cached> <price out> <limit in dollars> [tools] [rounds]: starts the gate outside, the race inside the container.
set -uo pipefail; cd "$(dirname "$0")"; export MSYS_NO_PATHCONV=1
OUT=$(cygpath -m "${OUT:?}" 2>/dev/null || echo "$OUT"); mkdir -p "$OUT"; : > "$OUT/calls.jsonl"; HERE=$(pwd -W 2>/dev/null || pwd); WORD=$(node -e 'console.log(crypto.randomUUID())')
ACCOUNT=$CLOUDFLARE_ACCOUNT_ID TOKEN=$CLOUDFLARE_API_TOKEN MODEL=$1 PRICE_IN=$2 PRICE_CACHED=$3 PRICE_OUT=$4 LIMIT=$5 LOG="$OUT/calls.jsonl" WORD=$WORD node gate.mjs > "$OUT/gate.log" 2>&1 & G=$!
trap 'kill $G' EXIT; sleep 1
docker run --rm --init --memory 5g --shm-size 1g -v "$HERE/race.mjs:/race/race.mjs:ro" -v "$HERE/site.mjs:/race/site.mjs:ro" -v "$HERE/browser_use_run.py:/race/browser_use_run.py:ro" -v "$OUT:/out" -e GATE="http://host.docker.internal:8799/$WORD" -e MODEL="$1" ${6:+-e ONLY="$6"} -e ROUNDS="${7:-3}" bench-agent-tools node race.mjs
