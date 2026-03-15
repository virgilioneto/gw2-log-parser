#!/usr/bin/env bash
# List .zevtc files in the CBT logs directory whose filename timestamp falls
# between two given dates (inclusive). Usage:
#   ./run.sh "YYYYMMDD-HHmm" "YYYYMMDD-HHmm" <TAG>
#   ./run.sh -external "YYYYMMDD-HHmm" "YYYYMMDD-HHmm" <TAG>

set -e

CBT_DIR="/mnt/c/Users/virgi/OneDrive/Documentos/Guild Wars 2/addons/arcdps/arcdps.cbtlogs/WvW (1)/Aksunamu Guardian"
EXTERNAL_DIR="/mnt/c/Users/virgi/OneDrive/Documentos/Guild Wars 2/addons/arcdps/arcdps.cbtlogs/WvW (1)/external"

if [[ $# -ge 1 && "$1" == "-external" ]]; then
  shift
  CBT_DIR="$EXTERNAL_DIR"
fi

MIN_SIZE_BYTES=1048576   # 1MB

if [[ $# -ne 3 ]]; then
  echo "Usage: $0 [-external] \"YYYYMMDD-HHmm\" \"YYYYMMDD-HHmm\" <TAG>" >&2
  exit 1
fi

start_input="$1"
end_input="$2"
target_guild="$3"
target_date="${start_input:0:8}"

# Input is YYYYMMDD-HHmm; filenames are YYYYMMDD-HHmmss, so append seconds for bounds
start_bound="${start_input}00"
end_bound="${end_input}59"

# Lexicographic comparison via sort (avoids [[ >= ]] parsing issues)
sorted_bounds=$(printf '%s\n' "$start_bound" "$end_bound" | sort)
if [[ "$sorted_bounds" != "$start_bound"$'\n'"$end_bound" ]]; then
  echo "Error: start date is after end date." >&2
  exit 1
fi

if [[ ! -d "$CBT_DIR" ]]; then
  echo "Error: directory does not exist: $CBT_DIR" >&2
  exit 1
fi

matches=()
for f in "$CBT_DIR"/*.zevtc; do
  [[ -f "$f" ]] || continue
  base=$(basename "$f" .zevtc)
  # Check timestamp is in range via sort (start_bound <= base <= end_bound)
  if [[ $base =~ ^[0-9]{8}-[0-9]{6}$ ]]; then
    mid=$(printf '%s\n' "$start_bound" "$base" "$end_bound" | sort | sed -n '2p')
    if [[ "$mid" == "$base" ]]; then
      size=$(stat -c %s "$f" 2>/dev/null) || continue
      [[ $size -gt $MIN_SIZE_BYTES ]] || continue
      matches+=( "$f" )
      echo "$f"
    fi
  fi
done

if [[ ${#matches[@]} -eq 0 ]]; then
  echo "No files found between $start_input and $end_input." >&2
else
  printf '%s\n' "${matches[@]}" | sort
fi

rm -rf logs
mkdir -p logs/static/$target_guild/$target_date logs/raw logs/parsed/json logs/parsed/tid

cp "${matches[@]}" logs/raw

docker run --rm -v ./config:/config -v ./logs/raw:/raw -v ./logs/parsed:/parsed gw2-ei-parser -c /config/ei-config.conf $(printf '/raw/%s\n' "${matches[@]##*/}")

mv logs/parsed/*.json logs/parsed/json/
docker run --rm -v ./logs/parsed/json:/json arcdps-top-stats-parser /json
mv logs/parsed/json/*.tid logs/parsed/tid/
#mv logs/parsed/*.html logs/static/$target_guild/$target_date

docker run --rm \
  -e DETAIL_HTML=/data/0-detail.html \
  -e TID_DIR=/data/logs/parsed/tid \
  -e DOWNLOAD_DIR=/output \
  -e OUTPUT_HTML=/output/0-detail.html \
  -v "$(pwd):/data" \
  -v "$(pwd)/logs/static/$target_guild/$target_date:/output" \
  tid-converter

scp -i ~/.ssh/id_rsa -r www gw2-log-tools@ssh-gw2-log-tools.alwaysdata.net:~/
ssh -i ~/.ssh/id_rsa gw2-log-tools@ssh-gw2-log-tools.alwaysdata.net "mkdir -p ~/www/_wvw/$target_guild/$target_date"
scp -i ~/.ssh/id_rsa -r logs/static/$target_guild gw2-log-tools@ssh-gw2-log-tools.alwaysdata.net:~/www/_wvw
