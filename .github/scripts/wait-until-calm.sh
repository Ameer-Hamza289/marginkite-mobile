#!/bin/bash
# A simulator that has just started keeps the Mac busy for minutes, and the screen then freezes for up to
# 90 seconds at a time. Waits until the work has died down, or ten minutes at most.
set -euo pipefail

cores=$(sysctl -n hw.ncpu)
for _ in $(seq 60); do
  load=$(sysctl -n vm.loadavg | awk '{ print $2 }')
  echo "Load $load on $cores cores"
  if awk -v load="$load" -v cores="$cores" 'BEGIN { exit !(load < cores * 1.5) }'; then exit 0; fi
  sleep 10
done
echo 'Still busy, going on anyway'
