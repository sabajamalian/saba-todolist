# Kaylee — History

## Project Context
**Project:** Todoist-Style Lists + Templates + MCP Connector
**Stack:** Web UI, HTTPS JSON API, MCP endpoint, SQLite (WAL), OAuth/Google, Azure App Service, GitHub Actions
**User:** Saba
**PRD:** prd.md

## Learnings

### M1 — Foundations (Completed)

**Architecture Patterns:**
- React 18 + Vite + React Router for navigation
- TypeScript with strict type checking
- CSS Modules for component-scoped styling (*.module.css pattern)
- Context API for auth state management (AuthContext)
- Protected route pattern for authentication guards
- Vite proxy configured to forward `/api` and `/mcp` to `http://localhost:3000`

**Key File Structure:**
- `/src/App.tsx` - Main app with routing and auth provider
- `/src/contexts/AuthContext.tsx` - Auth state management, checks /api/auth/me on mount
- `/src/components/Layout.tsx` - App shell with sidebar
- `/src/components/Sidebar.tsx` - Navigation for Lists/Templates, displays user info, logout button
- `/src/components/ProtectedRoute.tsx` - Route guard component
- `/src/pages/LoginPage.tsx` - Google OAuth login page, redirects to /api/auth/google
- `/src/pages/ListsPage.tsx` - Lists view (placeholder for M2)
- `/src/pages/TemplatesPage.tsx` - Templates view (placeholder for M4)
- `/src/types/auth.ts` - User and auth context type definitions
- `/src/api/client.ts` - API fetch wrapper with error handling
- `/src/vite-env.d.ts` - TypeScript declarations for CSS modules

**Design Decisions:**
- Clean, modern Todoist-inspired design (white sidebar, red accent color #db4c3f)
- Mobile-responsive layout (sidebar collapses on small screens)
- Gradient login page for visual appeal
- Google icon SVG for authentic OAuth branding
- Loading state while checking authentication
- User avatar + email displayed in sidebar when authenticated

**Auth Flow:**
1. App checks `/api/auth/me` on mount via AuthContext
2. If unauthenticated, redirect to `/login`
3. Login page has "Sign in with Google" button → `/api/auth/google`
4. After OAuth callback, user is redirected back to app
5. Protected routes verify user is authenticated before rendering
6. Logout calls `/api/auth/logout` and redirects to login

**Cross-Team Learnings:**
- **From Jayne:** Database schema & OAuth complete. Auth endpoints ready at `/api/auth/me`, `/api/auth/google`, `/api/auth/google/callback`, `/api/auth/logout`. User object includes id, email, name, photo_url. Session-based auth with httpOnly cookies.
- **From Zoe:** Auth flow tested (9 tests passing). Tests validate user creation, logout, session serialization. Pattern: mocked OAuth, in-memory database.
- **From Wash:** CI pipeline active. Vite dev server proxies `/api` to backend on localhost:3000. Local dev: `npm run dev` starts both servers concurrently.

**Next Steps for M2:**
- Fetch lists from backend API endpoint (to be defined by Jayne)
- Display lists in Sidebar with active selection
- Build ListDetail component showing list items
- Add create/edit/delete list modals
- Implement item UI components (checkboxes, titles, dates)
- Coordinate API contracts with Jayne (list/item response schemas)

### M2 — Lists (Completed)

**New Components Built:**
- `/src/components/ListDetail.tsx` - Main list view with title editing, item list, and add-item form
- `/src/components/ItemRow.tsx` - Individual list item with checkbox, content, edit/delete menu
- Updated `/src/components/Sidebar.tsx` - Now shows lists dynamically with "New List" button and inline create form

**New Hooks:**
- `/src/hooks/useLists.ts` - Manages lists state, fetch/create/update/delete operations with optimistic updates
- `/src/hooks/useItems.ts` - Manages items state for a given list, full CRUD + toggle completion

**API Integration:**
- `/src/api/client.ts` - Complete API functions for lists and items:
  - Lists: fetchLists, createList, updateList, deleteList
  - Items: fetchItems, createItem, updateItem, deleteItem, toggleItem
  - Enhanced apiFetch to handle 204 No Content responses
- `/src/types/lists.ts` - TypeScript types for List, Item, and all request/response schemas

**Navigation Pattern:**
- Lists page uses URL query params (`?list=<id>`) for list selection
- Sidebar and ListsPage both read/write the `list` query param via useSearchParams
- Clicking a list in sidebar updates URL and triggers ListDetail render
- Direct URL sharing works (e.g., `/?list=abc123`)

**UI/UX Features:**
- **Sidebar:**
  - Lists grouped under "My Lists" section
  - "+ button" to create new list with inline form
  - Active list highlighted with red accent background
  - Lists load on mount and auto-update on create
- **List Detail:**
  - Click title to rename (owner only)
  - "⋯" menu for rename/delete list actions (owner only)
  - Items displayed with checkboxes for completion toggle
  - Click item content to edit inline
  - "⋯" menu per item for edit/delete actions
  - Add item input at bottom (always visible)
  - Checkboxes turn red on hover, show checkmark when completed
  - Completed items have strikethrough and gray text
- **Mobile-responsive:** Sidebar adjusts for small screens, list view remains usable

**Design Patterns:**
- Inline editing for list titles and item content (click to edit, blur or Enter to save, Escape to cancel)
- Dropdown menus with backdrop overlay for list/item actions
- Optimistic UI updates in hooks (update state immediately, revert on error if needed)
- Menu buttons hidden until hover (cleaner UI, progressive disclosure)
- Form submission with Enter key support
- Auto-focus on create/edit inputs for keyboard-first UX

**Technical Decisions:**
- Used React hooks pattern (useLists, useItems) to encapsulate API logic and state
- Query params for list selection instead of React Router params (cleaner URLs, easier sharing)
- CSS Modules for all styling (scoped, maintainable)
- TypeScript strict types for all API responses and props
- Error handling via try-catch with console.error (simple for now, can enhance with toast notifications later)
- Items sorted by sort_order field on fetch/update

**Known Limitations & Future Work:**
- No drag-and-drop reordering yet (M3 feature)
- No error toast notifications (just console.error for now)
- No loading spinners on individual operations (only initial fetch)
- Delete confirmations use browser confirm() (could be custom modal)
- No keyboard shortcuts yet (e.g., Cmd+N for new list)

### 2025-03-02: M2 Cross-Agent Coordination

**Cross-Team Integration:**
- **From Jayne:** All M2 backend complete. List and item services with full CRUD, permission middleware enforcing owner/write/read, Zod validation on all inputs. API endpoints tested by Zoe's comprehensive test suite. Routes properly chained with auth and permission checks. Sort order auto-increment working for items.
- **From Zoe:** All 118 tests passing. Frontend correctly integrates with all API endpoints. Tests validate that UI respects permission model: owner can delete lists, write can edit items/titles, read users see read-only view. No permission bypasses possible in frontend (protected by middleware).
- **From Wash:** CI/CD pipeline active. Vite dev server proxies `/api` to backend on localhost:3000. Both packages build without errors. Tests run on every push/PR (118 passing).

**UI/API Integration Successful:**
- Lists sidebar dynamically loads from `/api/lists` (owned + shared)
- ListDetail view calls `/api/lists/:id/items` for items, sorted by sort_order
- Create/update/delete operations call correct endpoints with proper permission checks
- Query params (`?list=<id>`) enable URL sharing and navigation
- Inline editing pattern (click-to-edit) matches Todoist UX
- Permission enforcement happens server-side; frontend just disables unavailable actions
