# M3+M4 Backend Implementation - Jayne

**Date:** 2025-03-01  
**Agent:** Jayne (Backend Dev)  
**Scope:** Sharing and Templates API

## Decisions Made

### Sharing Implementation
1. **Email-based sharing**: Users share lists by email address lookup. Returns 404 if user not found (no invitation flow in MVP).
2. **Upsert logic**: If share already exists, update permission instead of creating duplicate.
3. **Owner-only operations**: All sharing endpoints require owner permission via requireListAccess('owner') middleware.
4. **Route mounting**: Sharing routes mounted on `/api/lists` for natural REST structure (e.g., POST /api/lists/:id/share).

### Templates Implementation
1. **Manual ownership checks**: Template routes check ownership explicitly (not using requireListAccess since templates are separate from lists).
2. **Auto-incrementing sortOrder**: Template items use same pattern as list items for consistent ordering.
3. **Apply template logic**:
   - "new_list": Creates list with template title (or custom title), copies items starting at sortOrder 0
   - "existing_list": Validates write access, appends items after max sortOrder in target list
4. **Route mounting**: Template routes on `/api/templates` and template-item routes on `/api` for /template-items/:id paths.

### Validation
- All request bodies validated with Zod schemas
- Title: 1-255 characters
- Content: 1-1000 characters
- UUID validation for listId in apply template

## API Surface

### M3 Sharing Endpoints
- POST /api/lists/:id/share - Share list with user by email
- DELETE /api/lists/:id/share/:userId - Remove share
- GET /api/lists/:id/shares - Get all shares for list

### M4 Templates Endpoints
- GET /api/templates - List user's templates
- POST /api/templates - Create template
- PATCH /api/templates/:id - Update template title
- DELETE /api/templates/:id - Delete template
- GET /api/templates/:id/items - Get template items
- POST /api/templates/:id/items - Add item to template
- PATCH /api/template-items/:id - Update template item
- DELETE /api/template-items/:id - Delete template item
- POST /api/templates/:id/apply - Apply template (new_list or existing_list)

## Rationale

**Why email-based sharing?**  
Simplest MVP approach. Users already authenticated via Google OAuth, so email is natural identifier. No invitation system needed for first version.

**Why upsert on share?**  
Prevents duplicate share records and allows changing permissions without deleting and recreating.

**Why manual ownership checks for templates?**  
Templates are independent entities (not tied to lists), so reusing list permission middleware would be awkward. Direct ownership check is clearer.

**Why append after max sortOrder?**  
When applying template to existing list, preserves user's existing item order. New items appear at bottom, which is expected behavior.

## Impact

- Frontend team (Kaylee) can build sharing UI using these endpoints
- Templates ready for UI integration and MCP tool implementation
- Permission model enforced consistently across all endpoints
- Ready for M5 MCP implementation
