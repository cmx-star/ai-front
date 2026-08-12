#!/bin/sh
set -eu

slug() {
    printf '%s' "$1" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9._-]+/-/g; s/^-+//; s/-+$//' | cut -c 1-80
}

project_root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
project_slug="$(slug "$(basename "$project_root")")"
[ -n "$project_slug" ] || project_slug="project"
notes_root="${CODEX_WORKFLOW_NOTES_ROOT:-$HOME/.codex/workflow-notes}"
conversation_id="${CODEX_THREAD_ID:-${CODEX_CONVERSATION_ID:-${THREAD_ID:-default}}}"
conversation_slug="$(slug "$conversation_id")"
[ -n "$conversation_slug" ] || conversation_slug="default"
pointer="$notes_root/$project_slug/active/$conversation_slug"

if [ -z "${1:-}" ]; then
    if [ -f "$pointer" ]; then
        work_item_id="$(tr -d '\r\n[:space:]' < "$pointer")"
        printf 'Active WorkItem: %s\n' "$work_item_id"
    else
        printf 'No active WorkItem for conversation %s.\n' "$conversation_slug"
    fi
    exit 0
fi

work_item_id="$1"
resolver="$(cd "$(dirname "$0")" && pwd)/resolve-plan-dir.sh"
contract_dir="$(CODEX_WORK_ITEM_ID="$work_item_id" sh "$resolver")"
if [ -z "$contract_dir" ] || [ ! -f "$contract_dir/plan.md" ]; then
    printf 'WorkItem plan not found: %s\n' "$work_item_id" >&2
    exit 1
fi

mkdir -p "$(dirname "$pointer")"
printf '%s\n' "$work_item_id" > "$pointer"
printf 'Active WorkItem set to: %s\nPath: %s\n' "$work_item_id" "$contract_dir"
