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
