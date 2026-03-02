# SPEC-1-Todoist-Style Lists + Templates + MCP Connector (PRD)

## Background

Users want a lightweight, Todoist-like place to manage checkable items organized into multiple lists (e.g., Groceries, Packing, Weekly Review) and to reuse common setups via **templates**. Collaboration is core: list owners can share lists with other users and decide whether collaborators can only view or can also edit.

A key differentiator is **LLM automation via an MCP (Model Context Protocol) server**, enabling ChatGPT (and other MCP clients) to read/update a user’s lists through a connector-style integration. This lets users manage lists in natural language (e.g., “Add eggs to my Grocery list”). OpenID-based sign-in (Google) reduces signup friction.

The product should be straightforward to deploy on **Azure**, with a **GitHub Actions** workflow and a concise README that clearly specifies required variables/secrets.

## Requirements

### Must (P0)

* **Accounts & Auth**

  * Users can sign up / log in.
  * Sign in with Google (OAuth).
* **Lists & Items**

  * Create, rename, delete lists.
  * Each list contains ordered checkable items (complete/incomplete).
  * CRUD items; toggle completion.
* **Ownership & Sharing**

  * Each list has an owner.
  * Owner can share a list with other users with one of two permissions:

    * Read-only
    * Full access (edit)
  * Owner can revoke sharing.
* **Templates**

  * Users can create **list templates** (saved list definitions with pre-added items).
  * A template can be used to:

    1. Create a brand-new list from the template, or
    2. Add the template’s items into an existing list.
* **MCP Server (Connector Support)**

  * Expose an MCP server endpoint that offers tools/commands for:

    * Listing a user’s lists
    * Reading list items
    * Adding items
    * Toggling completion
    * Creating lists from templates / applying template items
  * Per-user authentication so ChatGPT actions are scoped to the correct user.
* **Azure Deployment + CI/CD**

  * One-click-ish deploy to Azure using GitHub Actions.
  * README that’s not word-heavy, but includes:

    * Required environment variables
    * Required GitHub secrets
    * Minimal deployment steps

### Should (P1)

* **Activity basics**: list updated timestamps; “last modified by” shown to collaborators.
* **Conflict-safe edits**: optimistic concurrency (e.g., versioning) for concurrent item updates.
* **Search**: search items within a list.

### Could (P2)

* **Bulk actions**: add multiple items at once; clear completed.
* **Import/Export**: CSV/JSON export; optional import.

### Won’t (P3) — for MVP

* Complex task features (due dates, priorities, labels, reminders).
* Team/workspace hierarchy beyond individual user accounts.

## Method

### Product UX (MVP)

* Left navigation: **Lists** and **Templates**.
* List screen

  * List title
  * (Owner only) Share button
  * Add-item input
  * Item rows: checkbox, label, overflow (edit/delete)
* Templates screen

  * Create/edit template (title + items)
  * Actions:

    * Create a new list from template
    * Add template items to an existing list

### System Architecture (MVP)

* **Web UI**: responsive, mobile-web friendly.
* **API**: HTTPS JSON API used by the web UI.
* **MCP server**: HTTPS MCP endpoint used by ChatGPT and other MCP clients.
* **Database**: SQLite (db file).
* **Auth**: OAuth with Google sign-in; reuse the same OAuth identity for API + MCP.
* **Azure hosting**: App Service (web+api+mcp) + persistent storage for SQLite (db file).

#### Component diagram (PlantUML)

```plantuml
@startuml
skinparam componentStyle rectangle

actor User
actor "ChatGPT (MCP Client)" as ChatGPT

component "Web UI" as Web
component "API" as API
component "MCP Endpoint (/mcp)" as MCP
component "OAuth Provider" as OAuth

database "SQLite (db file)" as DB

User --> Web
Web --> API : HTTPS (access token)
API --> DB
API --> OAuth : token validation

ChatGPT --> MCP : HTTPS (MCP + OAuth token)
MCP --> DB
MCP --> OAuth : token validation
@enduml
```

### Authorization model

* List owner: full permissions.
* Shared user with **read** permission: can view list + items only.
* Shared user with **write** permission: can edit list title and CRUD items; cannot share/revoke; cannot delete list.
* Both API and MCP enforce the **same permission checks**.

### Data Model (MVP)

Use SQLite (single-file DB) for MVP.

* Constraint: run as **single instance** (no horizontal scaling) to avoid multi-writer issues.
* Recommendation: enable **WAL mode** for better concurrency.
* Keep schema portable so we can migrate to Postgres later.

Relational schema (suggested):

* `users`

  * `id` (uuid, pk)
  * `email` (unique)
  * `name`
  * `avatar_url`
  * `created_at`, `updated_at`

* `lists`

  * `id` (uuid, pk)
  * `owner_user_id` (fk -> users.id)
  * `title`
  * `created_at`, `updated_at`

* `list_items`

  * `id` (uuid, pk)
  * `list_id` (fk -> lists.id)
  * `content`
  * `is_completed` (bool)
  * `sort_order` (int)
  * `created_at`, `updated_at`

* `list_shares`

  * `id` (uuid, pk)
  * `list_id` (fk -> lists.id)
  * `shared_with_user_id` (fk -> users.id)
  * `permission` (enum: `read`, `write`)
  * `created_at`, `updated_at`
  * unique (`list_id`, `shared_with_user_id`)

* `templates`

  * `id` (uuid, pk)
  * `owner_user_id` (fk -> users.id)
  * `title`
  * `created_at`, `updated_at`

* `template_items`

  * `id` (uuid, pk)
  * `template_id` (fk -> templates.id)
  * `content`
  * `sort_order` (int)
  * `created_at`, `updated_at`

### API Surface (MVP)

* `GET /lists` (owned + shared)
* `POST /lists`
* `PATCH /lists/:id` (title)
* `DELETE /lists/:id` (owner only)
* `GET /lists/:id/items`
* `POST /lists/:id/items`
* `PATCH /items/:id` (content, is_completed, sort_order)
* `DELETE /items/:id`
* `POST /lists/:id/share` (owner only; add/update permission)
* `DELETE /lists/:id/share/:userId` (owner only)
* `GET /templates`
* `POST /templates`
* `PATCH /templates/:id`
* `DELETE /templates/:id`
* `POST /templates/:id/apply`

  * body: `{ target: "new_list" | "existing_list", list_id?, title? }`

### MCP Tools (MVP)

Expose a minimal tool set for ChatGPT automation:

* `list_lists`
* `get_list`
* `add_list_item`
* `toggle_list_item`
* `createt`

### Azure Deployment + GitHub Actions (MVP)

* Deploy the app to Azure App Service.
* Persist the SQLite `.db` file in one of these MVP-friendly ways:

  1. **App Service persistent storage**: store the DB under `/home/...` (Linux/container scenario), or
  2. **Azure Storage Mount**: mount an Azure Storage file share to a path like `/home/data` and store `app.db` there.

Microsoft’s guidance for mounting Azure Storage into App Service is via “Azure Storage Mount” in Configuration/Path mappings.

**Important MVP limitation:** SQLite + file storage implies **single instance** (scale out = off). If/when you need multi-instance scaling, migrate to a managed relational DB.

## Implementation

1. **Repo layout**

   * Single service hosting Web UI + API + MCP endpoint, or monorepo with separate packages.
2. **Auth**

   * Configure OAuth provider for Google sign-in.
   * Implement login/logout in web UI.
   * API/MCP validate access tokens and extract `user_id`.
3. **Database**

   * Create schema + migrations.
   * Add indexes:

     * `list_items(list_id, sort_order)`
     * `lists(owner_user_id)`
     * `list_shares(shared_with_user_id)`
4. **Core lists/items**

   * Implement list CRUD.
   * Implement item CRUD + completion toggle.
   * Sorting/reordering uses `sort_order`.
5. **Sharing**

   * Owner shares by email (lookup existing user; if not found, return “user not found” for MVP).
   * Enforce permission rules on every API + MCP action.
6. **Templates**

   * Template CRUD.
   * Apply template:

     * New list: create list, copy items
     * Existing list: append items after current max `sort_order`
7. **MCP endpoint**

   * Implement the tool definitions and handlers.
   * Ensure OAuth is required and tokens are validated.
   * Map tool calls to existing service layer so permissions match API.
8. **CI/CD + docs**

   * Azure infrastructure: App Service + Postgres.
   * GitHub Actions: build → test → deploy.
   * README: variables/secrets table + short checklist.

### Required runtime environment variables

* `SQLITE_DB_PATH` (e.g., `/home/data/app.db`)
* `OAUTH_ISSUER`
* `OAUTH_CLIENT_ID`
* `OAUTH_CLIENT_SECRET`
* `OAUTH_REDIRECT_URI`
* `MCP_BASE_URL`

### Required GitHub secrets (recommended OIDC approach)

* `AZURE_CLIENT_ID`
* `AZURE_TENANT_ID`
* `AZURE_SUBSCRIPTION_ID`
* `AZURE_WEBAPP_NAME` (or repo variable)

(Alternative: publish profile secret instead of OIDC)

## Milestones

1. **M1 — Foundations**: Auth + DB + basic shell UI
2. **M2 — Lists**: list CRUD + item CRUD + completion
3. **M3 — Sharing**: read vs write permissions + UI
4. **M4 — Templates**: CRUD + apply flows
5. **M5 — MCP**: MCP tools + auth + end-to-end testing with ChatGPT
6. **M6 — Azure deploy**: GitHub Actions + minimal README

## Gathering Results

### Acceptance checks

* Create list, add items, toggle completion, reorder, delete.
* Create template, apply to new list and existing list.
* Share list read-only: collaborator cannot modify anything.
* Share list write: collaborator can edit list title and items; cannot scalls perform the same operations as the UI and are# Operational checks
* Logs + error tracking in production.
* Token validation tests (expired tokens, wrong audience/issuer).
* Permission tests for every endpoint/tool.rics (MVP)
* Activation: % users who create 1+ list and 3+ items.
* Template adoption: % users who apply a template.
* MCP usage: tool calls per active user per week.

## Need Professional Help in Developing Your Architecture?

Please contact me at [sammuti.com](https://sammuti.com) :)
