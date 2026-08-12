<!-- TRELLIS:START -->
# Trellis Instructions

These instructions are for AI assistants working in this project.

This project is managed by Trellis. The working knowledge you need lives under `.trellis/`:

- `.trellis/workflow.md` — development phases, when to create tasks, skill routing
- `.trellis/spec/` — package- and layer-scoped coding guidelines (read before writing code in a given layer)
- `.trellis/workspace/` — per-developer journals and session traces
- `.trellis/tasks/` — active and archived tasks (PRDs, research, jsonl context)

If a Trellis command is available on your platform (e.g. `/trellis:finish-work`, `/trellis:continue`), prefer it over manual steps. Not every platform exposes every command.

If you're using Codex or another agent-capable tool, additional project-scoped helpers may live in:
- `.agents/skills/` — reusable Trellis skills
- `.codex/agents/` — optional custom subagents

## 文档与留痕语言

- 面向人的 Markdown 文档和任务留痕默认使用中文，包括 `prd.md`、
  `design.md`、`implement.md`、`progress.md`、research 和交接文档。
- 只有用户明确要求，或外部规范、公共契约、上游模板要求英文时，才使用英文正文。
- 命令、文件路径、代码标识、配置键、JSON/JSONL 字段名、枚举值和固定状态值
  保留原始形式，不做翻译。
- Markdown 中面向人的时间使用本地可读格式并标明 UTC 偏移；机器可解析字段继续使用
  ISO 8601。

## Code Intelligence

This project uses `code-review-graph`. Its repository-local index is stored in
`.code-review-graph/` and is initialized by `trellis init`.

- Before changing a function, class, or method, use `get_impact_radius_tool`.
- For unfamiliar code, prefer graph search, relationship, architecture, and
  flow tools before broad file scanning.
- Before committing, use `detect_changes_tool` to verify affected symbols,
  execution flows, and test gaps.
- Treat source files and project tests as authoritative when the graph is stale
  or incomplete.

Managed by Trellis. Edits outside this block are preserved; edits inside may be overwritten by a future `trellis update`.

<!-- TRELLIS:END -->
