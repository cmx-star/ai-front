#!/bin/sh
# planning-with-files: Stop-hook dispatcher for the WorkItem completion gate.
#
# Thin wrapper: discover sibling check-complete.sh and run it with --gate,
# passing the Stop hook's stdin JSON
# through so check-complete can read stop_hook_active and apply the gate
# decision table. Without a state-dir .mode file containing "gate", the
# command remains advisory. Gated mode does not auto-release by retry count.
#
# Always exits with check-complete's exit code. Without a .mode file containing
# "gate", check-complete --gate never blocks.

set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd 2>/dev/null)" || SCRIPT_DIR="."

TARGET="${SCRIPT_DIR}/check-complete.sh"
[ -n "${TARGET:-}" ] && [ -f "$TARGET" ] || exit 0

sh "$TARGET" --gate
