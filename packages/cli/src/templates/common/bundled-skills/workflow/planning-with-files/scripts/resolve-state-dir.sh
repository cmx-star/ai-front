#!/bin/sh
set -u

script_dir="$(cd "$(dirname "$0")" && pwd 2>/dev/null)" || script_dir="."
contract_dir="$(sh "$script_dir/resolve-plan-dir.sh" "${1:-}" 2>/dev/null)"
[ -n "$contract_dir" ] || exit 0
work_item_id="$(basename "$contract_dir")"
standard_root="$(dirname "$(dirname "$contract_dir")")"
printf '%s\n' "$standard_root/state/work-items/$work_item_id"
