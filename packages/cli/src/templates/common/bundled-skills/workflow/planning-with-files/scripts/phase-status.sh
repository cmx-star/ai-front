#!/bin/sh
set -eu

usage() { printf 'Usage: %s <task-id> <pending|in_progress|completed|blocked>\n' "$0" >&2; }
task_id="${1:-}"
status="${2:-}"
[ -n "$task_id" ] && [ -n "$status" ] || { usage; exit 2; }
case "$status" in pending|in_progress|completed|blocked) ;; complete) status="completed" ;; *) usage; exit 2 ;; esac

script_dir="$(cd "$(dirname "$0")" && pwd)"
contract_dir="$(sh "$script_dir/resolve-plan-dir.sh")"
[ -n "$contract_dir" ] && [ -f "$contract_dir/plan.md" ] || { printf '[task-status] No active WorkItem plan.md found.\n' >&2; exit 1; }
work_item_id="$(basename "$contract_dir")"
standard_root="$(dirname "$(dirname "$contract_dir")")"
project_root="$(dirname "$standard_root")"
project_cli="$standard_root/runtime/project-cli.mjs"
state_dir="$standard_root/state/work-items/$work_item_id"

if [ -f "$project_cli" ] && [ -f "$state_dir/tasks.json" ] && command -v node >/dev/null 2>&1; then
    (cd "$project_root" && node "$project_cli" task update --work-item "$work_item_id" --id "$task_id" --status "$status")
    exit $?
fi

plan_file="$contract_dir/plan.md"
temporary="$plan_file.tmp.$$"
awk -v target="$task_id" -v newstatus="$status" '
    BEGIN { active = 0; changed = 0 }
    /^### Task / {
        active = index($0, "`" target "`") > 0 || index($0, "Task " target ":") > 0 || index($0, "Task " target "：") > 0
    }
    active && /^- \*\*(状态|Status)[：:]\*\*/ {
        sub(/(状态|Status)[：:]\*\*.*/, "状态：** " newstatus)
        active = 0
        changed = 1
    }
    { print }
    END { if (!changed) exit 3 }
' "$plan_file" > "$temporary" || { rm -f "$temporary"; printf '[task-status] Task %s or status line not found in %s.\n' "$task_id" "$plan_file" >&2; exit 1; }
mv -f "$temporary" "$plan_file"
printf '[task-status] %s -> %s in %s\n' "$task_id" "$status" "$plan_file"
