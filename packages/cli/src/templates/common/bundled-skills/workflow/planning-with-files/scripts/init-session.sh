#!/bin/sh
set -eu

mode=""
work_item_id="${CODEX_WORK_ITEM_ID:-}"
title=""
scope=""
while [ $# -gt 0 ]; do
    case "$1" in
        --gated) mode="gate"; shift ;;
        --autonomous) mode="autonomous"; shift ;;
        --work-item) work_item_id="${2:-}"; shift 2 ;;
        --title) title="${2:-}"; shift 2 ;;
        --scope) scope="${2:-}"; shift 2 ;;
        -h|--help)
            printf 'Usage: %s --work-item ID [--title TEXT] [--scope path,path] [--gated|--autonomous]\n' "$0"
            exit 0
            ;;
        *) printf 'Unknown option: %s\n' "$1" >&2; exit 2 ;;
    esac
done

[ -n "$work_item_id" ] || { printf 'init-session requires --work-item ID.\n' >&2; exit 2; }

script_dir="$(cd "$(dirname "$0")" && pwd)"
skill_dir="$(cd "$script_dir/.." && pwd -P)"
skill_group="$(dirname "$skill_dir")"
init="$skill_group/local-evidence-flow/scripts/init-workflow-notes.sh"
[ -f "$init" ] || { printf 'Missing init script: %s\n' "$init" >&2; exit 1; }

set -- --work-item "$work_item_id"
[ -z "$title" ] || set -- "$@" --title "$title"
[ -z "$scope" ] || set -- "$@" --scope "$scope"
contract_dir="$(sh "$init" "$@")"
standard_root="$(dirname "$(dirname "$contract_dir")")"
state_dir="$standard_root/state/work-items/$work_item_id"
mkdir -p "$state_dir"
[ -z "$mode" ] || printf '%s\n' "$mode" > "$state_dir/.mode"
printf '%s\n' "$contract_dir"
