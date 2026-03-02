# Routing Rules

## Domain Routing

| Domain | Primary | Secondary |
|--------|---------|-----------|
| Architecture, scope, trade-offs | Mal | — |
| Web UI, components, CSS, layout | Kaylee | Mal (review) |
| API endpoints, database, auth | Jayne | Mal (review) |
| MCP server, MCP tools | Jayne | Mal (review) |
| OAuth, Google sign-in | Jayne | Wash |
| Azure deployment, infrastructure | Wash | Mal |
| GitHub Actions, CI/CD | Wash | Jayne |
| Tests, quality, edge cases | Zoe | — |
| Templates (UI) | Kaylee | Jayne |
| Templates (API) | Jayne | Kaylee |
| Sharing/permissions (UI) | Kaylee | Jayne |
| Sharing/permissions (API) | Jayne | Zoe (review) |
| README, docs | Wash | Mal |

## Keyword Routing

| Keywords | Route to |
|----------|----------|
| button, form, page, component, CSS, layout, responsive | Kaylee |
| endpoint, API, database, schema, migration, query, auth, OAuth, MCP | Jayne |
| deploy, Azure, Actions, CI, CD, pipeline, infra, secrets | Wash |
| test, spec, edge case, coverage, quality | Zoe |
| architecture, design, scope, trade-off, decision | Mal |

## @copilot Routing

Issues labeled `squad:copilot` are auto-assigned to @copilot. Best fit: single-file fixes, test writing, docs. Lead (Mal) triages suitability before labeling.
