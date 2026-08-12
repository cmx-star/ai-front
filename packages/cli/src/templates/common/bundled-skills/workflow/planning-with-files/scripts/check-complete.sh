#!/usr/bin/env bash
set -eu

gate=0
[ "${1:-}" = "--gate" ] && gate=1
script_dir="$(cd "$(dirname "$0")" && pwd)"
contract_dir="$(sh "$script_dir/resolve-plan-dir.sh" 2>/dev/null)"
if [ -z "$contract_dir" ] || [ ! -f "$contract_dir/plan.md" ]; then
    printf '[planning-with-files] No active WorkItem.\n'
    exit 0
fi

work_item_id="$(basename "$contract_dir")"
state_dir="$(sh "$script_dir/resolve-state-dir.sh")"
state_file="$state_dir/state.json"
tasks_file="$state_dir/tasks.json"
mode_file="$state_dir/.mode"
status=""
if [ -f "$state_file" ]; then
    if command -v node >/dev/null 2>&1; then
        status="$(node -e 'const s=require(process.argv[1]); console.log(s.status ?? "")' "$state_file")"
    else
        status="$(sed -n 's/.*"status"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$state_file" | head -1)"
    fi
fi

total=0
completed=0
in_progress=0
pending=0
blocked=0
if [ -f "$tasks_file" ] && command -v node >/dev/null 2>&1; then
    counts="$(node -e 'const s=require(process.argv[1]); const t=s.tasks||[]; const c=(x)=>t.filter(v=>v.status===x).length; console.log([t.length,c("completed"),c("in_progress"),c("pending"),c("blocked")].join(" "))' "$tasks_file")"
    read -r total completed in_progress pending blocked <<< "$counts"
else
    plan_file="$contract_dir/plan.md"
    total="$(grep -c '^### Task ' "$plan_file" || true)"
    completed="$(grep -Ec '\*\*(状态|Status)[：:]\*\* completed' "$plan_file" || true)"
    in_progress="$(grep -Ec '\*\*(状态|Status)[：:]\*\* in_progress' "$plan_file" || true)"
    pending="$(grep -Ec '\*\*(状态|Status)[：:]\*\* pending' "$plan_file" || true)"
    blocked="$(grep -Ec '\*\*(状态|Status)[：:]\*\* blocked' "$plan_file" || true)"
fi

printf '[planning-with-files] WorkItem %s: %s/%s Task completed; state=%s.\n' "$work_item_id" "$completed" "$total" "${status:-unknown}"
[ "$gate" -eq 1 ] || exit 0
[ -f "$mode_file" ] && grep -q '^gate$' "$mode_file" || exit 0

stdin_json=""
[ -t 0 ] || stdin_json="$(cat 2>/dev/null)"
printf '%s' "$stdin_json" | tr '\n' ' ' | grep -q '"stop_hook_active"[[:space:]]*:[[:space:]]*true' && exit 0

case "$status" in completed|ready_for_integration) exit 0 ;; esac
if [ "$status" = "awaiting_user_review" ]; then
    printf '{"decision":"block","reason":"[planning-with-files] WorkItem %s 正在等待用户最终审核，未批准前不能完成。"}\n' "$work_item_id"
    exit 0
fi

if [ "$total" -gt 0 ] && [ "$completed" -eq "$total" ] && [ -z "$status" ]; then
    printf '[planning-with-files] 所有 Task 已完成，但没有最终审核状态。\n'
fi
printf '{"decision":"block","reason":"[planning-with-files] WorkItem %s 尚未完成或审核（completed=%s/%s, in_progress=%s, pending=%s, blocked=%s, state=%s）。"}\n' \
    "$work_item_id" "$completed" "$total" "$in_progress" "$pending" "$blocked" "${status:-unknown}"
