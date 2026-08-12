---
name: local-evidence-flow
description: 把用户显式输入的 `/flow` 请求路由到一个证据驱动阶段。不要因为任务含糊、规模较大、需要调试或审查、风险较高或工具调用较多而自行进入 Flow。
---

# 本地证据 Flow

只在用户明确输入 `/flow` 时使用。其他工作仍走直接模式；复杂度、歧义、调试、审查或工具调用数量都不会自动触发 Flow。

## 主键和状态

- WorkItem 是需求主键；Conversation 只通过 Run 绑定 WorkItem，不能作为需求目录名。
- 一个 Run 只能绑定一个 WorkItem 或 Delivery。
- 并行 Run 必须使用不同 workspace/worktree，WorkItem 的写入范围不得重叠。
- 正式 WorkItem 读取 `spec.md`、`plan.md` 和 `progress.md`，Task、checkpoint 与 receipt 使用 JSON。

## 阶段

```text
frame -> solution -> slice -> build -> verify -> review
```

`diagnose` 是证据驱动的旁路阶段，可以返回 `frame`、`build`、`verify` 或 `review`。技术方案阶段使用 `solution`；`design` 保留给 UI/UX 设计规范，不作为 Flow 技术阶段。

阶段职责：

- `frame`：目标、范围、排除项、验收、验证和必须由用户决定的问题。
- `solution`：项目事实、技术方案、取舍、影响区域、公共契约和回退路径。
- `slice`：Task、依赖、写入范围、顺序、验收和验证命令。
- `build`：实际改动、命令结果、失败尝试和待验证项。
- `diagnose`：症状、复现、证据、根因和下一动作。
- `verify`：成功 receipt、检查结果和未验证风险。
- `review`：正确性、安全、兼容性、范围漂移、测试缺口和剩余风险。

## Flow Gate 协议

每个阶段结束时先存储精确 JSON，再展示简洁检查点。顶层结果形状为：

```workflow-result
{"protocol":"workflow-gate/v2","kind":"flow_stage","work_item_id":"WI-001","run_id":"R-001","stage":"<frame|solution|slice|build|diagnose|verify|review>","status":"<in_progress|passed|blocked>","summary":"...","next_stage":"<stage|awaiting_user_review|ready_for_integration|null>","data":{},"evidence":[]}
```

```bash
python3 "$HOME/.codex/hooks/workflow_gate.py" checkpoint <<'JSON'
{ ...完整 workflow-result JSON... }
JSON
```

推进规则：

- `passed` 只能沿标准阶段顺序推进。
- `in_progress` 和 `blocked` 使用 `next_stage: null`。
- 独立 WorkItem 的 `review` 通过后进入 `awaiting_user_review`。
- Delivery 中的 WorkItem 的 `review` 通过后进入 `ready_for_integration`。
- 未获得用户最终审核，不得进入 `completed`。
- Stop 门禁持续 fail-closed，不按重试次数自动放行。

`verify` 的必需检查通过 receipt 执行，并把每个 `WORKFLOW_RECEIPT` ID 写入 `data.receipt_ids`：

```bash
python3 "$HOME/.codex/hooks/workflow_gate.py" receipt --stage verify -- <verification-command>
```

## 阶段路由

- 要求或边界不清：`flow-frame-contract`。
- 技术方案、官方文档或公共接口：`flow-source-design`。
- 多步骤切分或请求委派：`flow-slice-plan`。
- 范围明确的实施、测试或重构：`flow-build`。
- 失败、回归或性能异常：`flow-diagnose`。
- 完成证据或浏览器检查：`flow-verify`。
- 审查、发布或交接：`flow-review-ship`。

每次只加载一个阶段。阶段通过且仍有下一阶段时，在同一请求中继续；只在确实阻塞、等待重大决策或进入最终用户审核时停止。重大决策或最终审核通过可靠的对话载体展示一次，并把背景、选择和最终影响写入 `spec.md`；展示后立即等待。恢复时先读取 Markdown、状态文件和对话记录，不得重复展示。平台原生问题能力仅按 `portable-interaction-output` 作为可选增强。只有用户在同一请求中显式要求子代理时才委派。

## 持久化

需要跨上下文恢复时初始化 WorkItem：

```bash
"${CODEX_HOME:-$HOME/.codex}/skills/local-evidence-flow/scripts/init-workflow-notes.sh" --work-item WI-001 --title "需求标题"
```

标准项目生成：

```text
.usr-ai-frontend/work-items/WI-001/spec.md
.usr-ai-frontend/work-items/WI-001/plan.md
.usr-ai-frontend/state/work-items/WI-001/progress.md
```

未初始化 `.usr-ai-frontend` 的项目在仓库外使用同样的三文件模型。Conversation 只保存到 WorkItem 的活动映射，不复制文件。
