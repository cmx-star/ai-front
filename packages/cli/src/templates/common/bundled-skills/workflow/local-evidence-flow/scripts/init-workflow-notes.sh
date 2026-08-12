#!/usr/bin/env bash
set -eu

usage() {
  printf 'Usage: %s --work-item ID [--title TEXT] [--scope path,path]\n' "$0" >&2
}

slug() {
  printf '%s' "$1" \
    | tr '[:upper:]' '[:lower:]' \
    | sed -E 's/[^a-z0-9._-]+/-/g; s/^-+//; s/-+$//' \
    | cut -c 1-80
}

work_item_id="${CODEX_WORK_ITEM_ID:-}"
title=""
scope=""
while [ $# -gt 0 ]; do
  case "$1" in
    --work-item) work_item_id="${2:-}"; shift 2 ;;
    --title) title="${2:-}"; shift 2 ;;
    --scope) scope="${2:-}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) printf 'Unknown option: %s\n' "$1" >&2; usage; exit 2 ;;
  esac
done

case "$work_item_id" in
  ''|*[!A-Za-z0-9._-]*) printf 'WorkItem ID 必须使用字母、数字、点、下划线或连字符。\n' >&2; exit 2 ;;
esac
[ -n "$title" ] || title="$work_item_id"

project_root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
project_name="$(basename "$project_root")"
project_slug="$(slug "$project_name")"
[ -n "$project_slug" ] || project_slug="project"

standard_root="$project_root/.usr-ai-frontend"
project_cli="$standard_root/runtime/project-cli.mjs"
contract_dir="$standard_root/work-items/$work_item_id"
state_dir="$standard_root/state/work-items/$work_item_id"

if [ -f "$project_cli" ] && command -v node >/dev/null 2>&1; then
  set -- work-item create --id "$work_item_id" --title "$title"
  [ -z "$scope" ] || set -- "$@" --scope "$scope"
  (cd "$project_root" && node "$project_cli" "$@") >/dev/null
else
  notes_root="${CODEX_WORKFLOW_NOTES_ROOT:-$HOME/.codex/workflow-notes}"
  standard_root="$notes_root/$project_slug"
  contract_dir="$standard_root/work-items/$work_item_id"
  state_dir="$standard_root/state/work-items/$work_item_id"
  mkdir -p "$contract_dir" "$state_dir"

  script_dir="$(cd "$(dirname "$0")" && pwd)"
  skills_root="$(cd "$script_dir/../.." && pwd)"
  template_root="$skills_root/planning-with-files/templates"
  for name in spec plan; do
    target="$contract_dir/$name.md"
    if [ ! -f "$target" ]; then
      sed -e "s/{{WORK_ITEM_ID}}/$work_item_id/g" -e "s/{{TITLE}}/$title/g" "$template_root/$name.md" > "$target"
    fi
  done
  if [ ! -f "$state_dir/progress.md" ]; then
    sed -e "s/{{WORK_ITEM_ID}}/$work_item_id/g" -e "s/{{TITLE}}/$title/g" "$template_root/progress.md" > "$state_dir/progress.md"
  fi
  if [ ! -f "$state_dir/state.json" ]; then
    printf '{\n  "schemaVersion": 1,\n  "workItemId": "%s",\n  "status": "draft"\n}\n' "$work_item_id" > "$state_dir/state.json"
  fi
fi

notes_root="${CODEX_WORKFLOW_NOTES_ROOT:-$HOME/.codex/workflow-notes}"
active_dir="$notes_root/$project_slug/active"
mkdir -p "$active_dir"
conversation_id="${CODEX_THREAD_ID:-${CODEX_CONVERSATION_ID:-${THREAD_ID:-default}}}"
conversation_slug="$(slug "$conversation_id")"
[ -n "$conversation_slug" ] || conversation_slug="default"
printf '%s\n' "$work_item_id" > "$active_dir/$conversation_slug"

printf '%s\n' "$contract_dir"
