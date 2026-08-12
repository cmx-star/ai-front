# MCP Setup

code-review-graph and ABCoder are recommended when bootstrapping Trellis specs because they expose architecture and AST context to the agent. They are tool choices, not platform requirements. Configure them through whatever MCP mechanism your agent host provides.

## code-review-graph

code-review-graph builds a repository-local code knowledge graph. Use it for module boundaries, execution flows, dependency relationships, blast radius, and graph queries.

### Install and Index

```bash
# Run from the repository root. uvx downloads an isolated runner when needed.
uvx code-review-graph build --repo .

# Check index status.
uvx code-review-graph status --repo .

# Incrementally update from the commit recorded by status.
uvx code-review-graph update --repo . --base <indexed-sha>
```

The index is written to `.code-review-graph/` in the repository. Keep it project-local so two repositories can be analyzed in parallel without sharing graph state. A normal index is enough for spec bootstrapping; embeddings are optional and may add dependencies or external-provider requirements.

### MCP Server Command

Use a project-level MCP entry so the server always resolves the repository from that project's root. For Codex, `.codex/config.toml` should contain:

```toml
[mcp_servers.code-review-graph]
command = "uvx"
args = ["code-review-graph", "serve", "--repo", "."]
cwd = "."
```

### Useful Tools

| Tool | Purpose |
|------|---------|
| `get_minimal_context_tool` | Get compact graph status, risk, communities, and suggested next tools |
| `get_architecture_overview_tool` | Inspect communities and cross-community coupling |
| `semantic_search_nodes_tool` | Find code entities by keyword or semantic similarity |
| `query_graph_tool` | Inspect callers, callees, imports, tests, and other predefined relationships |
| `get_impact_radius_tool` | Understand blast radius for changed files |
| `detect_changes_tool` | Check changed nodes, affected flows, and review priorities before finishing |

## ABCoder

ABCoder parses code into UniAST and gives precise package, file, and node-level structure. Use it for signatures, type shapes, implementations, dependencies, and reverse references.

### Install

```bash
go install github.com/cloudwego/abcoder@latest
abcoder --help
```

### Parse Repositories

```bash
abcoder parse /absolute/path/to/package \
  --lang typescript \
  --name package-name \
  --output ~/abcoder-asts
```

For monorepos, parse each package with a stable `--name` so task notes can reference the same repository names.

### MCP Server Command

Use this server command in the host's MCP configuration:

```bash
abcoder mcp ~/abcoder-asts
```

### Useful Tools

| Tool | Layer | Purpose |
|------|-------|---------|
| `list_repos` | 1 | List parsed repositories |
| `get_repo_structure` | 2 | Inspect packages and files |
| `get_package_structure` | 3 | Inspect nodes within a package |
| `get_file_structure` | 3 | Inspect functions, classes, types, and signatures in a file |
| `get_ast_node` | 4 | Retrieve code, dependencies, references, and implementations |

## Verification

After configuration, verify from the agent host that both MCP servers are visible. Then run one simple query against each server before starting the spec writing pass.

```bash
uvx code-review-graph status --repo .
ls ~/abcoder-asts/*.json
```
