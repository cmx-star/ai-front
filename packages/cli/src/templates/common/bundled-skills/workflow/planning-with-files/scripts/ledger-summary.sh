#!/bin/sh
set -eu

script_dir="$(cd "$(dirname "$0")" && pwd)"
contract_dir="$(sh "$script_dir/resolve-plan-dir.sh")"
state_dir="$(sh "$script_dir/resolve-state-dir.sh")"
[ -n "$contract_dir" ] && [ -n "$state_dir" ] || exit 0
work_item_id="$(basename "$contract_dir")"
tasks_file="$state_dir/tasks.json"
state_file="$state_dir/state.json"

entries=0
for file in "$state_dir"/ledger-*.jsonl; do
    [ -f "$file" ] || continue
    count="$(grep -c '"tick"' "$file" || true)"
    entries=$((entries + count))
done

task_summary="tasks: unavailable"
if [ -f "$tasks_file" ] && command -v node >/dev/null 2>&1; then
    task_summary="$(node -e 'const s=require(process.argv[1]);const t=s.tasks||[];const c=x=>t.filter(v=>v.status===x).length;console.log(`tasks: ${c("completed")}/${t.length} completed; in_progress=${c("in_progress")}; blocked=${c("blocked")}`)' "$tasks_file")"
fi
status="unknown"
[ -f "$state_file" ] && status="$(sed -n 's/.*"status"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$state_file" | head -1)"
[ -n "$status" ] || status="unknown"

printf '=== WORK ITEM LEDGER ===\n'
printf 'work_item: %s\nstate: %s\n%s\nentries: %s\n' "$work_item_id" "$status" "$task_summary" "$entries"
for file in "$state_dir"/ledger-*.jsonl; do
    [ -f "$file" ] || continue
    agent="$(basename "$file" .jsonl)"
    agent="${agent#ledger-}"
    event="$(tail -1 "$file" | sed -n 's/.*"event":"\([A-Za-z_]*\)".*/\1/p')"
    printf 'agent %s: %s\n' "$agent" "${event:-none}"
done
printf '========================\n'
