# Kaylee Decisions — M3 (Sharing) + M4 (Templates)

**Date:** 2025-03-02  
**Agent:** Kaylee (Frontend Dev)  
**Milestones:** M3 (Sharing UI), M4 (Templates Page)

## UI/UX Decisions

### Share Dialog Design
- **Modal overlay pattern**: Used fixed backdrop with click-to-close for share dialog
- **Inline permission selection**: Permission dropdown (read/write) next to email input for quick access
- **Share list display**: Shows existing shares with name, email, permission, and remove button
- **Owner-only share button**: Share button only visible to list owners in ListDetail header
- **Shared indicator**: Added 👥 emoji badge to shared lists in sidebar for quick visual identification

### Templates Page Layout
- **Two-column layout**: Left sidebar for templates list + right content area for template detail
- **Consistent with lists page**: Mirrors existing lists page structure (sidebar + detail view)
- **Query params navigation**: `?template=<id>` enables direct linking and browser back/forward
- **Apply template dropdown**: Multi-step process (select action, then provide details) keeps UI clean

### Template Items vs List Items
- **Visual differentiation**: Template items use bullets (•) instead of checkboxes to distinguish from list items
- **No completion state**: Template items don't have is_completed since they're definitions, not tasks
- **Same editing pattern**: Inline click-to-edit matches list items for consistency

## Technical Decisions

### API Client Structure
- **Separate function groups**: Shares, Templates, Template Items each have dedicated API functions
- **Type safety**: All request/response types defined in `/src/types/lists.ts`
- **Optimistic updates**: UI updates immediately, reverts on error if needed
- **Error handling**: Console.error for now; could enhance with toast notifications later

### State Management
- **React hooks pattern**: useTemplates and useTemplateItems follow same pattern as useLists/useItems
- **Local state in components**: Share dialog manages its own state independently
- **Query params for routing**: Avoids complex React Router nested routes

### Apply Template Flow
- **Two-target support**: "Create new list" vs "Add to existing list" handled in single API call
- **List refetch after apply**: Ensures sidebar shows newly created lists immediately
- **Form validation**: Disabled submit buttons when required fields are empty
- **Menu auto-close**: Apply menu closes after successful template application

## Open Questions for Team

### Backend API Contracts
- **Share API**: Assumes `GET /api/lists/:id/shares` returns array of ListShare with user details (name, email)
- **Template Items API**: Assumes template items use separate endpoint `/template-items/:id` for updates/deletes
- **Apply template response**: Assumes `POST /api/templates/:id/apply` returns the created/updated List

### Permission Model
- **Shared list indicator**: Frontend expects `is_shared` boolean on List objects. Backend should set this flag when list has any shares.
- **Template permissions**: Assumes all templates are private to owner (no sharing of templates in MVP)

### Future Enhancements
- **Real-time updates**: When a list is shared with me, it should appear in my sidebar without refresh
- **Notification system**: User should be notified when someone shares a list with them
- **Template sharing**: Could templates also be shared like lists? (Out of scope for M4)
- **Drag-and-drop**: Both list items and template items could benefit from reordering UI

## Dependencies Satisfied
- **Jayne**: Need share endpoints (`POST /lists/:id/share`, `DELETE /lists/:id/share/:userId`, `GET /lists/:id/shares`)
- **Jayne**: Need template endpoints (full CRUD + apply action)
- **Jayne**: Need `is_shared` flag on List objects returned by GET /lists

## Files Changed
- `/src/components/ShareDialog.tsx` (new)
- `/src/components/ShareDialog.module.css` (new)
- `/src/components/ListDetail.tsx` (updated: added share button)
- `/src/components/ListDetail.module.css` (updated: header actions layout)
- `/src/components/Sidebar.tsx` (updated: shared badge)
- `/src/components/Sidebar.module.css` (updated: badge styling)
- `/src/components/TemplateDetail.tsx` (new)
- `/src/components/TemplateDetail.module.css` (new)
- `/src/components/TemplateItemRow.tsx` (new)
- `/src/components/TemplateItemRow.module.css` (new)
- `/src/pages/TemplatesPage.tsx` (updated: full implementation)
- `/src/pages/TemplatesPage.module.css` (updated: two-column layout)
- `/src/hooks/useTemplates.ts` (new)
- `/src/api/client.ts` (updated: share + template functions)
- `/src/types/lists.ts` (updated: share + template types)
