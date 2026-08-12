#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/../../.." && pwd)"
package_cli="$repo_root/packages/ai-frontend-standard/bin/usr-frontend-ai.mjs"
init_script="$repo_root/workflow/local-evidence-flow/scripts/init-workflow-notes.sh"
planning_scripts="$repo_root/workflow/planning-with-files/scripts"
sandbox="$(mktemp -d "${TMPDIR:-/tmp}/work-item-contract.XXXXXX")"
trap 'rm -rf "$sandbox"' EXIT

checkpoint_stage() {
  stage="$1"
  data="$2"
  printf '{"stage":"%s","status":"passed","summary":"%s passed","data":%s,"evidence":[]}' "$stage" "$stage" "$data" \
    | node .usr-ai-frontend/runtime/project-cli.mjs flow checkpoint --work-item WI-001 --input - >/dev/null
}

export HOME="$sandbox/home"
export CODEX_WORKFLOW_NOTES_ROOT="$HOME/.codex/workflow-notes"
mkdir -p "$HOME"

standard="$sandbox/standard-project"
mkdir -p "$standard"
standard="$(cd "$standard" && pwd -P)"
git -C "$standard" init -q
node "$package_cli" init --target "$standard" --platform codex --write >/dev/null

export CODEX_THREAD_ID="conversation-1"
cd "$standard"
contract_dir="$("$init_script" --work-item WI-001 --title "标准需求" --scope src/a)"
test "$contract_dir" = "$standard/.usr-ai-frontend/work-items/WI-001"
test -f "$contract_dir/spec.md"
test -f "$contract_dir/plan.md"
test -f "$standard/.usr-ai-frontend/state/work-items/WI-001/progress.md"

printf '%s' '{"tasks":[{"id":"task-1","title":"实现","status":"in_progress"}]}' \
  | node "$standard/.usr-ai-frontend/runtime/project-cli.mjs" task set --work-item WI-001 --input - >/dev/null
"$planning_scripts/init-session.sh" --work-item WI-001 --gated >/dev/null

resolved="$("$planning_scripts/resolve-plan-dir.sh")"
test "$resolved" = "$contract_dir"
inject_output="$("$planning_scripts/inject-plan.sh")"
grep -q 'WorkItem: WI-001' <<< "$inject_output"
gate_output="$(printf '%s' '{"stop_hook_active":false}' | "$planning_scripts/gate-stop.sh")"
grep -q '"decision":"block"' <<< "$gate_output"

"$planning_scripts/phase-status.sh" task-1 completed >/dev/null
grep -q '"status": "completed"' "$standard/.usr-ai-frontend/state/work-items/WI-001/tasks.json"

node .usr-ai-frontend/runtime/project-cli.mjs flow init --work-item WI-001 >/dev/null
checkpoint_stage frame '{"goal":"完成需求","scope":["src"],"exclusions":[],"acceptance":["行为可验证"],"verification":["true"],"openDecisions":[]}'
checkpoint_stage solution '{"facts":["已有实现"],"approach":["最小修改"],"tradeoffs":[],"impactAreas":["runtime"],"publicContracts":[],"rollback":["撤回修改"]}'
checkpoint_stage slice '{"tasks":[{"id":"task-1","goal":"实现","writeScope":["src"],"dependencies":[],"acceptance":["测试通过"],"verification":["true"]}]}'
checkpoint_stage build '{"changedFiles":["src/example"],"commands":[],"failures":[],"pendingVerification":["true"]}'
receipt_output="$(node .usr-ai-frontend/runtime/project-cli.mjs flow receipt --work-item WI-001 --stage verify -- true 2>&1)"
receipt_id="$(sed -n 's/^WORKFLOW_RECEIPT=//p' <<< "$receipt_output")"
test -n "$receipt_id"
checkpoint_stage verify "{\"receiptIds\":[\"$receipt_id\"],\"checks\":[\"定向检查\"],\"unverifiedRisks\":[]}"
checkpoint_stage review '{"findings":[],"testGaps":[],"remainingRisks":[],"deliverySummary":"可以提交用户审核"}'
gate_output="$(printf '%s' '{"stop_hook_active":false}' | "$planning_scripts/gate-stop.sh")"
grep -q '等待用户最终审核' <<< "$gate_output"

node .usr-ai-frontend/runtime/project-cli.mjs flow review --work-item WI-001 --decision approved --summary "用户确认通过" >/dev/null
gate_output="$(printf '%s' '{"stop_hook_active":false}' | "$planning_scripts/gate-stop.sh")"
if grep -q '"decision":"block"' <<< "$gate_output"; then
  printf 'completed WorkItem must not be blocked\n' >&2
  exit 1
fi

"$planning_scripts/ledger-append.sh" progress "完成标准项目验证" --task task-1 --files src/a >/dev/null
ledger_summary="$("$planning_scripts/ledger-summary.sh")"
grep -q 'work_item: WI-001' <<< "$ledger_summary"
"$planning_scripts/attest-plan.sh" >/dev/null
attestation="$("$planning_scripts/attest-plan.sh" --show)"
grep -q 'SHA-256:' <<< "$attestation"

export CODEX_THREAD_ID="conversation-2"
test -z "$("$planning_scripts/resolve-plan-dir.sh")"
"$planning_scripts/set-active-plan.sh" WI-001 >/dev/null
test "$("$planning_scripts/resolve-plan-dir.sh")" = "$contract_dir"

fallback="$sandbox/fallback-project"
mkdir -p "$fallback"
fallback="$(cd "$fallback" && pwd -P)"
git -C "$fallback" init -q
cd "$fallback"
export CODEX_THREAD_ID="fallback-conversation"
fallback_contract="$("$init_script" --work-item WI-FALLBACK --title "兜底需求")"
test -f "$fallback_contract/spec.md"
test -f "$fallback_contract/plan.md"
fallback_root="$(dirname "$(dirname "$fallback_contract")")"
test -f "$fallback_root/state/work-items/WI-FALLBACK/progress.md"
"$planning_scripts/init-session.sh" --work-item WI-FALLBACK --gated >/dev/null
"$planning_scripts/phase-status.sh" 1 completed >/dev/null
grep -q '状态：\*\* completed' "$fallback_contract/plan.md"
gate_output="$(printf '%s' '{"stop_hook_active":false}' | "$planning_scripts/gate-stop.sh")"
grep -q '"decision":"block"' <<< "$gate_output"

retired_files="$(find "$sandbox" -type f \( -name task_plan.md -o -name findings.md -o -name decision-notes.md \))"
if test -n "$retired_files"; then
  printf 'retired planning files were generated\n' >&2
  exit 1
fi

if rg -n 'frame->design|<frame\|design|next_stage[^[:cntrl:]]*completed' \
  "$repo_root/workflow/local-evidence-flow" \
  "$repo_root/workflow/flow-frame-contract" \
  "$repo_root/workflow/flow-slice-plan" \
  "$repo_root/workflow/flow-build" \
  "$repo_root/packages/ai-frontend-standard/templates/platforms"; then
  printf 'source Skill contract still contains retired Flow transitions\n' >&2
  exit 1
fi

printf 'work-item source Skill contract passed\n'
