#!/bin/sh
set -eu

script_dir="$(cd "$(dirname "$0")" && pwd)"
contract_dir="$(sh "$script_dir/resolve-plan-dir.sh")"
[ -n "$contract_dir" ] && [ -f "$contract_dir/plan.md" ] || { printf '[plan-attest] No active WorkItem plan.md found.\n' >&2; exit 1; }

plan_file="$contract_dir/plan.md"
state_dir="$(sh "$script_dir/resolve-state-dir.sh")"
mkdir -p "$state_dir"
attestation_file="$state_dir/plan.sha256"

compute_hash() {
    if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | awk '{print $1}'
    elif command -v shasum >/dev/null 2>&1; then shasum -a 256 "$1" | awk '{print $1}'
    else printf 'No SHA-256 utility available.\n' >&2; return 1
    fi
}

case "${1:-}" in
    --show)
        [ -f "$attestation_file" ] || { printf '[plan-attest] No attestation set.\n' >&2; exit 1; }
        printf 'Plan: %s\nSHA-256: %s\n' "$plan_file" "$(cat "$attestation_file")"
        ;;
    --clear)
        rm -f "$attestation_file"
        printf '[plan-attest] Cleared %s\n' "$attestation_file"
        ;;
    '' )
        hash="$(compute_hash "$plan_file")"
        temporary="$attestation_file.tmp.$$"
        printf '%s\n' "$hash" > "$temporary"
        mv -f "$temporary" "$attestation_file"
        printf '[plan-attest] Locked %s\nSHA-256: %s\n' "$plan_file" "$hash"
        ;;
    *) printf 'Usage: %s [--show|--clear]\n' "$0" >&2; exit 2 ;;
esac
