# Testing Decisions: M3 (Sharing) + M4 (Templates)

**Date:** 2025-01-20  
**Author:** Zoe (Tester)  
**Context:** M3 and M4 API test suites

## Decisions Made

### 1. Sharing via Email Lookup (not invitation system)
**Decision:** Share endpoint accepts user email and looks up existing user. Returns 404 if user doesn't exist.  
**Rationale:** PRD specifies MVP should not have invitation system. Users can only share with existing registered users.  
**Impact:** Jayne should implement user lookup by email. Kaylee's UI should handle 404 and show "user not found" message.

### 2. Duplicate Share Updates Permission
**Decision:** If a user is already shared on a list, re-sharing updates the permission level instead of returning an error.  
**Rationale:** Better UX. Matches modern sharing patterns (Google Docs, Notion). Avoids need for separate "update permission" endpoint.  
**Impact:** Jayne should use UPSERT pattern or check for existing share before inserting.

### 3. Owner-Only Operations
**Decision:** Only list owner can:
- Share list with others
- Revoke shares
- View list of shares
- Delete the list

Write-permission users can edit but not share/delete.  
**Rationale:** Prevents permission escalation attacks. Maintains clear ownership model.  
**Impact:** Jayne must check `list.owner_user_id === user.id` for these operations.

### 4. Template Application Modes
**Decision:** Template apply endpoint uses `target` field with two values:
- `"new_list"`: Creates a new list with template items (requires `title`)
- `"existing_list"`: Appends template items to existing list (requires `listId`)

**Rationale:** Single endpoint handles both use cases. Clear, explicit API design.  
**Impact:** Kaylee's UI needs two distinct flows. Jayne implements branching logic based on `target`.

### 5. Sort Order Preservation
**Decision:** When applying templates:
- New list: Items start at sort_order 0, 1, 2...
- Existing list: Items start at (max_sort_order + 1) and continue sequentially

**Rationale:** Preserves template item order. Prevents sort_order conflicts. Simple and predictable.  
**Impact:** Jayne should query `MAX(sort_order)` before inserting template items.

### 6. Empty Templates Allowed
**Decision:** Templates with zero items can be created and applied.  
**Rationale:** Some users may want to create template structure first, add items later. Edge case should not error.  
**Impact:** Jayne should handle empty item arrays gracefully. Kaylee's UI should allow saving empty templates.

### 7. Cannot Share List With Yourself
**Decision:** POST /api/lists/:id/share returns 400 if user tries to share with their own email.  
**Rationale:** Owner already has full access. Sharing with self creates confusing UX and database redundancy.  
**Impact:** Jayne should check `targetUser.id !== req.user.id` before creating share.

## Test Implementation Notes

- All tests use inline Express routes (not importing from codebase) to test API contracts before implementation
- Mock authentication uses `x-user-id` header for simplicity
- SQLite boolean handling: tests assert `toBe(0)` and `toBe(1)` instead of `toBe(false)` and `toBe(true)`
- Permission tests systematically cover: owner, write user, read user, unauthorized user, unauthenticated
- Cascade deletes verified: deleting list removes items and shares; deleting template removes template items

## Open Questions

None - all decisions align with PRD requirements.
