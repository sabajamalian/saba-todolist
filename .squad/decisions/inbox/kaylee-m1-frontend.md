# Frontend Architecture & Design Decisions (M1)

**Date:** 2025-01-20
**Author:** Kaylee (Frontend Dev)
**Status:** Implemented

## Context

Built the web UI foundation for the Todoist-style list app, implementing M1-F1 (App shell & navigation) and M1-F2 (Auth UI flow). Need to establish consistent patterns for styling, routing, and state management.

## Decisions

### 1. CSS Modules for Styling
- **Choice:** CSS Modules (*.module.css) over global CSS or CSS-in-JS
- **Rationale:** Component-scoped styles, no naming conflicts, zero runtime cost, works out-of-box with Vite
- **Files:** Layout.module.css, Sidebar.module.css, LoginPage.module.css, ListsPage.module.css, TemplatesPage.module.css
- **Pattern:** Import as `import styles from './Component.module.css'` then use `className={styles.className}`

### 2. Context API for Auth State
- **Choice:** React Context API over external state library
- **Rationale:** Built-in, sufficient for MVP auth state, avoids extra dependencies
- **Implementation:** AuthContext wraps entire app, provides `{ user, loading, error, logout }`
- **Files:** src/contexts/AuthContext.tsx, src/types/auth.ts

### 3. Protected Route Pattern
- **Choice:** Higher-order component pattern for route protection
- **Implementation:** ProtectedRoute component checks auth state, shows loading spinner while checking, redirects to /login if unauthenticated
- **Usage:** Wraps all authenticated routes in App.tsx

### 4. Layout Component with Sidebar
- **Choice:** Single Layout component with embedded Sidebar
- **Rationale:** All authenticated pages share same layout, keeps routing clean
- **Responsive:** Sidebar collapses to horizontal nav on mobile (media query @ 768px)

### 5. Design Aesthetic
- **Color Scheme:** White sidebar, red accent (#db4c3f matching Todoist), gradient login page
- **Typography:** System font stack (-apple-system, BlinkMacSystemFont, Segoe UI, etc.)
- **Icons:** Emoji icons for nav items (📋 Lists, 📄 Templates) - simple, no icon library needed
- **Google OAuth:** Official Google colors in SVG icon for authenticity

### 6. API Client Pattern
- **Choice:** Simple wrapper function `apiFetch<T>()` over axios or complex client
- **Features:** Generic typing, automatic JSON parsing, error handling, Content-Type header
- **Location:** src/api/client.ts

### 7. TypeScript Strictness
- **Choice:** Maintain strict TypeScript checks from Mal's architecture
- **Added:** vite-env.d.ts for CSS module type declarations
- **Pattern:** Explicit types for User, AuthContextValue, component props

## Consequences

**Positive:**
- Clean, modern UI matching Todoist aesthetic
- Type-safe throughout (no any types)
- Responsive design works on mobile
- Auth flow is clear and secure
- Build passes with no errors or warnings

**Trade-offs:**
- CSS Modules require separate .module.css files (more files, but better organization)
- No advanced state management (fine for MVP, may need Redux/Zustand later)
- Emoji icons are simple but may need proper icon library for more actions

**Next Steps (M2):**
- Implement list sidebar with fetched data
- Build ListDetail component with item list
- Add create/edit/delete list functionality
- Connect to backend API endpoints (coordinate with Jayne)
