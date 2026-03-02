# Work Items — M1 (Foundations) & M2 (Lists)

## M1 — Foundations

### Jayne (Backend)

#### M1-B1: Database schema & migrations
- **Files:** `packages/server/src/db/schema.ts`, `packages/server/src/db/migrate.ts`
- Define all 6 tables (users, lists, list_items, list_shares, templates, template_items) using Drizzle ORM
- Create migration runner that initializes SQLite with WAL mode + foreign keys
- Add indexes: `list_items(list_id, sort_order)`, `lists(owner_user_id)`, `list_shares(shared_with_user_id)`

#### M1-B2: Google OAuth backend
- **Files:** `packages/server/src/auth/google.ts`, `packages/server/src/routes/auth.ts`, `packages/server/src/middleware/auth.ts`
- Configure passport-google-oauth20 strategy
- Implement routes: `GET /api/auth/google`, `GET /api/auth/google/callback`, `POST /api/auth/logout`, `GET /api/auth/me`
- Implement `requireAuth` middleware that validates session and attaches user to request
- Upsert user record on first login (create in `users` table)

#### M1-B3: Express server setup & session config
- **Files:** `packages/server/src/index.ts`
- Wire up express-session, passport initialization, CORS
- Mount auth routes
- In production, serve `packages/web/dist` as static files
- Add error handling middleware

### Kaylee (Frontend)

#### M1-F1: App shell & navigation
- **Files:** `packages/web/src/App.tsx`, `packages/web/src/components/Sidebar.tsx`, `packages/web/src/components/Layout.tsx`
- Create responsive layout with left sidebar navigation (Lists, Templates)
- Add routing for `/` (lists) and `/templates`
- Basic CSS/styling setup (recommend a lightweight solution like CSS modules or Tailwind)

#### M1-F2: Auth UI flow
- **Files:** `packages/web/src/pages/LoginPage.tsx`, `packages/web/src/hooks/useAuth.ts`, `packages/web/src/api/client.ts`
- Login page with "Sign in with Google" button
- `useAuth` hook: check `/api/auth/me`, redirect to login if unauthenticated
- Wrap App in auth context provider
- Show user avatar/name in sidebar when logged in

### Wash (DevOps)

#### M1-D1: CI pipeline
- **Files:** `.github/workflows/ci.yml`
- Finalize build + test job (already stubbed)
- Add caching for npm dependencies
- Add lint step once ESLint is configured

#### M1-D2: Local dev environment
- **Files:** `.env.example`, `README.md`
- Document local setup steps in README (clone, npm install, copy .env, npm run dev)
- Ensure `npm run dev` runs server + web concurrently
- Document required Google OAuth credentials setup

### Zoe (Tester)

#### M1-T1: Auth flow tests
- **Files:** `packages/server/src/__tests__/auth.test.ts`
- Test OAuth callback creates user in DB
- Test `/api/auth/me` returns user when authenticated, 401 when not
- Test logout clears session

#### M1-T2: Database schema tests
- **Files:** `packages/server/src/__tests__/db.test.ts`
- Test migration creates all tables
- Test foreign key constraints work
- Test WAL mode is enabled

---

## M2 — Lists

### Jayne (Backend)

#### M2-B1: List service & routes
- **Files:** `packages/server/src/services/lists.ts`, `packages/server/src/routes/lists.ts`
- Implement list CRUD in service layer: `createList`, `getListsForUser`, `updateList`, `deleteList`
- `getListsForUser` returns owned lists + lists shared with the user
- Wire up routes: `GET /api/lists`, `POST /api/lists`, `PATCH /api/lists/:id`, `DELETE /api/lists/:id`
- `DELETE` is owner-only (return 403 otherwise)

#### M2-B2: Item service & routes
- **Files:** `packages/server/src/services/items.ts`, `packages/server/src/routes/items.ts`
- Implement item CRUD: `createItem`, `getItemsForList`, `updateItem`, `deleteItem`, `toggleItem`
- New items get `sort_order = max(sort_order) + 1` for the list
- Wire up routes: `GET /api/lists/:id/items`, `POST /api/lists/:id/items`, `PATCH /api/items/:id`, `DELETE /api/items/:id`
- Validate list access before any item operation

#### M2-B3: Permission middleware
- **Files:** `packages/server/src/middleware/permissions.ts`
- Implement `requireListAccess('read' | 'write' | 'owner')` middleware
- Check: owner has all perms, shared-write can CRUD items + edit title, shared-read can only view
- Used by both list and item routes

#### M2-B4: Request validation with Zod
- **Files:** `packages/server/src/routes/lists.ts`, `packages/server/src/routes/items.ts`
- Add Zod schemas for request bodies (create list, update list, create item, update item)
- Return 400 with validation errors on bad input

### Kaylee (Frontend)

#### M2-F1: Lists sidebar & creation
- **Files:** `packages/web/src/components/Sidebar.tsx`, `packages/web/src/hooks/useLists.ts`, `packages/web/src/api/client.ts`
- Fetch and display user's lists in sidebar
- "New List" button + inline create form
- Click list to navigate/select it

#### M2-F2: List detail view
- **Files:** `packages/web/src/pages/ListsPage.tsx`, `packages/web/src/components/ListDetail.tsx`, `packages/web/src/components/ItemRow.tsx`
- Show list title (editable by owner/writer)
- List of items with checkboxes for completion toggle
- Add-item input at top or bottom of list
- Item overflow menu: edit, delete
- Rename and delete list actions (owner only)

#### M2-F3: API integration for lists & items
- **Files:** `packages/web/src/api/client.ts`, `packages/web/src/hooks/useLists.ts`, `packages/web/src/hooks/useItems.ts`
- API functions: `fetchLists`, `createList`, `updateList`, `deleteList`
- API functions: `fetchItems`, `createItem`, `updateItem`, `deleteItem`, `toggleItem`
- Hooks with loading/error states

### Zoe (Tester)

#### M2-T1: List CRUD API tests
- **Files:** `packages/server/src/__tests__/lists.test.ts`
- Test create, read, update, delete lists
- Test only owner can delete
- Test `GET /api/lists` returns owned + shared lists

#### M2-T2: Item CRUD API tests
- **Files:** `packages/server/src/__tests__/items.test.ts`
- Test create, read, update, delete items
- Test toggle completion
- Test sort_order auto-increment
- Test permission checks (read-only user cannot modify)

#### M2-T3: Permission enforcement tests
- **Files:** `packages/server/src/__tests__/permissions.test.ts`
- Test owner can do everything
- Test shared-write user can CRUD items but not delete list or share
- Test shared-read user can only view
- Test unauthenticated requests get 401
- Test unauthorized requests get 403
