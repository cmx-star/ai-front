#!/bin/sh
set -u

slug() {
    printf '%s' "$1" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9._-]+/-/g; s/^-+//; s/-+$//' | cut -c 1-80
}

project_root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
project_slug="$(slug "$(basename "$project_root")")"
[ -n "$project_slug" ] || project_slug="project"

if [ -n "${CODEX_WORK_ITEM_DIR:-}" ] && [ -f "$CODEX_WORK_ITEM_DIR/plan.md" ]; then
    printf '%s\n' "$CODEX_WORK_ITEM_DIR"
    exit 0
fi

work_item_id="${CODEX_WORK_ITEM_ID:-${1:-}}"
if [ -z "$work_item_id" ]; then
    notes_root="${CODEX_WORKFLOW_NOTES_ROOT:-$HOME/.codex/workflow-notes}"
    conversation_id="${CODEX_THREAD_ID:-${CODEX_CONVERSATION_ID:-${THREAD_ID:-default}}}"
    conversation_slug="$(slug "$conversation_id")"
    [ -n "$conversation_slug" ] || conversation_slug="default"
    pointer="$notes_root/$project_slug/active/$conversation_slug"
    [ -f "$pointer" ] && work_item_id="$(tr -d '\r\n[:space:]' < "$pointer" 2>/dev/null)"
fi

[ -n "$work_item_id" ] || exit 0
candidate="$project_root/.usr-ai-frontend/work-items/$work_item_id"
if [ -f "$candidate/plan.md" ]; then
    printf '%s\n' "$candidate"
    exit 0
fi

notes_root="${CODEX_WORKFLOW_NOTES_ROOT:-$HOME/.codex/workflow-notes}"
candidate="$notes_root/$project_slug/work-items/$work_item_id"
[ -f "$candidate/plan.md" ] && printf '%s\n' "$candidate"
exit 0
