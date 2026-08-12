---
name: planning-with-files
description: 为 Codex 工作流提供可持久恢复的 WorkItem 规划。维护 spec.md、plan.md、progress.md 和必要的 JSON 执行状态，使工作能跨上下文恢复，同时不把 Conversation 当作需求主键。
---

# WorkItem 文件化规划

此 Skill 用于需要跨上下文、跨 Run 或跨执行者恢复的复杂工作。WorkItem 是稳定需求主键；Conversation 只是活动 Run 的映射键。

## 文件模型

标准项目使用：

```text
.usr-ai-frontend/work-items/<work-item>/spec.md
.usr-ai-frontend/work-items/<work-item>/plan.md
.usr-ai-frontend/state/work-items/<work-item>/progress.md
.usr-ai-frontend/state/work-items/<work-item>/state.json
.usr-ai-frontend/state/work-items/<work-item>/tasks.json
```

- `spec.md`：目标、范围、排除项、方案、验收和重大决策。
- `plan.md`：Task、依赖、允许写入范围、顺序和验证。
- `progress.md`：跨 Run 的动作、命令、失败尝试、结果和下一步。
- Markdown 是跨平台恢复、人工审核和版本控制的主要来源。JSON 只保存项目运行时需要的实时 Task、Flow、checkpoint、receipt 和审核投影；没有对应运行时时不得要求平台生成这些状态。

不再创建 `task_plan.md`、`findings.md` 或 `decision-notes.md`。证据进入 `spec.md` 的依据或决策部分，执行证据进入 `progress.md`、checkpoint 或 receipt。

## 初始化

```bash
"${CODEX_HOME:-$HOME/.codex}/skills/local-evidence-flow/scripts/init-workflow-notes.sh" \
  --work-item WI-001 \
  --title "需求标题" \
  --scope src/feature-a
```

项目存在 `.usr-ai-frontend/runtime/project-cli.mjs` 时，脚本调用项目运行时创建 WorkItem；否则在 `~/.codex/workflow-notes/<project>/` 下创建相同三文件结构。

## 规则

1. 正式复杂任务先确定 WorkItem ID，再初始化文件；不得使用 Conversation ID 代替 WorkItem ID。
2. 开始或恢复前读取 `spec.md`、`plan.md` 和 `progress.md`。
3. 重大范围、公共契约、依赖、数据、安全、不可逆操作和写入冲突记录到 `spec.md`，再通过可靠的对话载体请求用户决定。平台原生问题控件只作可选展示，不能成为恢复前提。
4. 普通实现细节不提问；执行选择和失败尝试写入 `progress.md`。
5. `plan.md` 同一时间最多一个 Task 为进行中；若项目运行时维护 `tasks.json`，它必须与 Markdown 的任务含义一致，不能取代 Markdown 中的范围、顺序和验收说明。
6. 完成声明必须对应 receipt、测试或其他可核验证据。
7. `review` 后只能进入 `awaiting_user_review` 或 `ready_for_integration`，不得直接完成。
8. 新 Run 复用原三文件；不得为新对话复制一套规划文件。当前轮次的简短计划和状态优先通过对话输出，原生计划面板仅作为可选投影。

## 脚本

- `resolve-plan-dir.sh`：解析当前 WorkItem 的契约目录。
- `set-active-plan.sh`：把当前 Conversation 映射到一个 WorkItem。
- `inject-plan.sh`：输出当前 WorkItem 的紧凑恢复上下文。
- `phase-status.sh`：兼容命令名，实际更新 `plan.md` 中的 Task 状态。
- `check-complete.sh`、`gate-stop.sh`：检查 Task 与最终审核状态，门禁不会按次数自动放行。
- `attest-plan.sh`：为 `plan.md` 提供 SHA-256 证明。
- `ledger-append.sh`、`ledger-summary.sh`：在 WorkItem 状态目录维护 JSONL 执行账本。

该 Skill 不自动注册全局 Hook。平台 Hook 应通过项目运行时解析 Run 和 WorkItem。
