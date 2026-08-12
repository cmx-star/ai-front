---
name: local-evidence-flow
description: 把用户显式输入的 `/flow` 请求路由到一个证据驱动阶段。不要因为任务含糊、规模较大、需要调试或审查、风险较高或工具调用较多而自行进入 Flow。
---

# 本地证据 Flow

只在用户明确输入 `/flow` 时使用。其他工作仍走直接模式；复杂度、歧义、调试、审查或工具调用数量都不会自动触发 Flow。

## 主键和状态

- Trellis Task 是需求主键；Conversation 只通过
  `.trellis/.runtime/sessions/<context>.json` 绑定 Task，不能作为任务目录名。
- 一个 Conversation 同时只绑定一个 Task。不同 Conversation 可以绑定不同
  Task；需要共同处理同一 Task 时复用同一个 `.trellis/tasks/<task>/`，不要复制任务文件。
- 并行写入必须使用不同 workspace/worktree，Task 的写入范围不得重叠。
- 正式 Task 读取 `prd.md`、可选 `design.md`、可选 `implement.md` 和
  `progress.md`；命令 receipt 写入 `receipts.jsonl`，生命周期与最终审核写入
  `task.json`。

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

## 阶段证据

每个阶段结束时先把可恢复证据写入当前 Task，再展示简洁检查点：

```bash
python3 ./.trellis/scripts/task.py progress <task> "frame 已通过：范围与验收标准已确认" --kind checkpoint
python3 ./.trellis/scripts/task.py receipt <task> --stage verify -- <verification-command>
python3 ./.trellis/scripts/task.py status <task> --json
```

- 阶段只沿 `frame -> solution -> slice -> build -> verify -> review` 推进；
  `diagnose` 可以返回前述任一阶段。
- `progress.md` 记录阶段、决定、偏离、失败尝试和下一动作。
- `receipts.jsonl` 保存验证命令、退出码、时间和运行标识。
- `prd.md`、`design.md`、`implement.md`、`progress.md` 等面向人的 Markdown
  默认使用中文；只有用户明确要求或外部契约要求英文时才使用英文。命令、路径、
  代码标识、JSON/JSONL 字段名、枚举值和固定状态值保留原始形式。
- Markdown 时间使用本地可读格式并标明 UTC 偏移；`receipts.jsonl`、`task.json`
  等机器字段继续使用 ISO 8601。
- `review` 结束后进入用户最终审核。新 Task 未获得 `approved` 前不得归档，
  不按重试次数自动放行。

## 阶段路由

- 要求或边界不清：读取 `references/frame.md`。
- 技术方案、官方文档或公共接口：读取 `references/solution.md`。
- 多步骤切分或请求委派：读取 `references/slice.md`。
- 范围明确的实施、测试或重构：读取 `references/build.md`。
- 失败、回归或性能异常：读取 `references/diagnose.md`。
- 完成证据或浏览器检查：读取 `references/verify.md`。
- 审查、发布或交接：读取 `references/review.md`。

每次只加载一个阶段参考。阶段通过且仍有下一阶段时，在同一请求中继续；只在确实阻塞、等待重大决策或进入最终用户审核时停止。重大决策或最终审核通过可靠的对话载体展示一次，并把背景、选择和最终影响写入 `prd.md` 或 `design.md`；展示后立即等待。恢复时先读取 Task Markdown、`task.json`、receipt 和对话记录，不得重复展示。平台原生问题能力仅按 `portable-interaction-output` 作为可选增强。只有用户在同一请求中显式要求子代理时才委派。

## 持久化

需要跨上下文恢复时创建或绑定 Trellis Task：

```bash
python3 ./.trellis/scripts/task.py create "需求标题" --slug <task-slug> --package <package>
python3 ./.trellis/scripts/task.py start <task>
```

标准任务目录：

```text
.trellis/tasks/<task>/task.json
.trellis/tasks/<task>/prd.md
.trellis/tasks/<task>/design.md       # 复杂任务按需创建
.trellis/tasks/<task>/implement.md    # 多切片任务按需创建
.trellis/tasks/<task>/progress.md
.trellis/tasks/<task>/receipts.jsonl
```

Conversation 的活动映射保存在 `.trellis/.runtime/sessions/`，不复制文件，
也不创建 `.usr-ai-frontend` 或仓库外的第二套任务目录。
