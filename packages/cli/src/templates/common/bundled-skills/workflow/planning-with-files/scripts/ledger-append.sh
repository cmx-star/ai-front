#!/bin/sh
set -eu

valid_events="progress task_complete error gate_block attest note"
usage() {
    printf 'Usage: %s <event> <summary> [--agent NAME] [--task ID] [--files f1,f2]\n' "$0" >&2
}

event="${1:-}"
summary="${2:-}"
[ -n "$event" ] && [ -n "$summary" ] || { usage; exit 2; }
shift 2
case " $valid_events " in *" $event "*) ;; *) printf 'Invalid event: %s\n' "$event" >&2; exit 2 ;; esac

agent="main"
task=""
files=""
while [ $# -gt 0 ]; do
    case "$1" in
        --agent) agent="${2:-}"; shift 2 ;;
        --task|--phase) task="${2:-}"; shift 2 ;;
        --files) files="${2:-}"; shift 2 ;;
        *) usage; exit 2 ;;
    esac
done
agent="$(printf '%s' "$agent" | tr -cd 'A-Za-z0-9_-')"
[ -n "$agent" ] || agent="main"

script_dir="$(cd "$(dirname "$0")" && pwd)"
state_dir="$(sh "$script_dir/resolve-state-dir.sh")"
[ -n "$state_dir" ] || { printf '[ledger] No active WorkItem.\n' >&2; exit 1; }
mkdir -p "$state_dir"
ledger="$state_dir/ledger-$agent.jsonl"
lock="$state_dir/.ledger-lock"

escape() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' | tr '\001-\037' ' '; }
max_tick() {
    maximum=0
    for file in "$state_dir"/ledger-*.jsonl; do
        [ -f "$file" ] || continue
        for tick in $(sed -n 's/.*"tick"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p' "$file"); do
            [ "$tick" -le "$maximum" ] || maximum="$tick"
        done
    done
    printf '%s' "$maximum"
}
files_json="[]"
if [ -n "$files" ]; then
    files_json="["
    old_ifs="$IFS"
    IFS=','
    first=1
    for item in $files; do
        escaped="$(escape "$item")"
        if [ "$first" -eq 1 ]; then
            files_json="$files_json\"$escaped\""
            first=0
        else
            files_json="$files_json,\"$escaped\""
        fi
    done
    IFS="$old_ifs"
    files_json="$files_json]"
fi
append() {
    tick=$(( $(max_tick) + 1 ))
    printf '{"tick":%s,"ts":"%s","agent":"%s","task":"%s","event":"%s","summary":"%s","files":%s}\n' \
        "$tick" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$agent" "$(escape "$task")" "$event" "$(escape "$(printf '%s' "$summary" | cut -c1-200)")" "$files_json" >> "$ledger"
    printf '%s' "$tick"
}

if command -v flock >/dev/null 2>&1; then
    written="$( (flock -w 5 9 || true; append) 9>"$lock" )"
    rm -f "$lock"
else
    written="$(append)"
fi
printf '[ledger] tick %s -> %s\n' "$written" "$ledger"
