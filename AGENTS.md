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

Managed by Trellis. Edits outside this block are preserved; edits inside may be overwritten by a future `trellis update`.

<!-- TRELLIS:END -->

<!-- code-review-graph:start -->
# code-review-graph - Code Intelligence

This project uses `code-review-graph` as its only code knowledge graph. The local index lives in `.code-review-graph/`.

## Required Workflow

- Before modifying a function, class, or method, use `get_impact_radius_tool` and report high-risk or wide-reaching results before editing.
- For unfamiliar code, prefer `semantic_search_nodes_tool`, `query_graph_tool`, `get_architecture_overview_tool`, and flow tools before broad file scanning.
- Before committing, run `detect_changes_tool` and confirm the affected files, symbols, flows, and test gaps match the intended scope.
- Use source files and project tests as the final authority when graph output is incomplete or stale.

## Index Maintenance

Check the current index from the repository root:

```bash
uvx code-review-graph status --repo "$PWD"
```

Refresh it after substantial changes:

```bash
uvx code-review-graph update --repo "$PWD" --brief
```

<!-- code-review-graph:end -->
