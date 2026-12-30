# Brand Yatra CMS — Security Specification & Threat Model

## 1. Core Data Invariants
1. **Strict Admin Access Control**: Only verified users with Firebase custom claims (`admin == true`, `role in ['super_admin', 'editor']`) that are not deactivated in `/admins/{uid}`, or an active record in `/admins/{uid}` (`active == true`), can manage CMS configuration, drafts, media metadata, leads, or admin accounts. Initial bootstrap (`tanik.creativemonk@gmail.com`) is performed exclusively server-side via `ADMIN_BOOTSTRAP_EMAIL` and `setCustomUserClaims()`.
2. **Zero Public Admin Registration**: Public visitors and uninvited authenticated users cannot create or elevate records in `/admins/{uid}` or `/adminInvites/{inviteId}`.
3. **Draft vs. Published Isolation**: Documents with `status != 'published'` in `/services`, `/projects`, `/clients`, and `/articles` are readable strictly by verified administrators (`isAdmin()`).
4. **Private Leads Isolation (`/leads/{leadId}`)**: Public visitors may create a single inquiry with `status == 'new'` and bounded, validated fields, but can never `get`, `list`, `update`, or `delete` any lead document.
5. **Strict Key & Type Enforcement**: Every write requires `keys().hasAll(...)` and `keys().hasOnly(...)`, type validation, explicit string `.size()` bounds, bounded list sizes, and server timestamp integrity (`createdAt == request.time`, `updatedAt == request.time`, immutable `createdAt`).
6. **Path ID Poisoning Guard**: Every single-document target enforces `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars).

## 2. Adversarial "Dirty Dozen" Attack Payloads
1. **Unverified Admin Email Spoof**: Token has `email: "tanik.creativemonk@gmail.com"` with `email_verified: false` (or without `admin: true` claim) -> `PERMISSION_DENIED`.
2. **Self-Assigned Admin Escalation**: Visitor writes `/admins/{ownUid}` with `role: "super_admin"` without matching `/adminInvites` -> `PERMISSION_DENIED`.
3. **Ghost Field Injection on Lead Create**: Public visitor sends `/leads/{id}` with extra field `isAdminApproved: true` -> Rejected by `keys().hasOnly(...)`.
4. **Public Lead List/Read Scraping**: Unauthenticated or non-admin user queries `/leads` -> `PERMISSION_DENIED`.
5. **Lead Status Tampering**: Public visitor creates a lead with `status: "qualified"` instead of `"new"` -> `PERMISSION_DENIED`.
6. **Draft Content Leak**: Public visitor queries `/articles` with `status == 'draft'` or fetches `/articles/{draftId}` -> `PERMISSION_DENIED`.
7. **Unbounded Payload / Denial-of-Wallet**: Public visitor sends a 10KB `projectDetails` string on `/leads` -> Rejected by `.size() <= 4000`.
8. **ID Poisoning**: Write to `/services/invalid%20slug%20with%20spaces` or 200-char ID -> Rejected by `isValidId()`.
9. **Client Timestamp Forgery**: Write with client-supplied past `createdAt` or `updatedAt != request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Update on `/admins/{uid}` trying to mutate `uid` or `createdAt` -> `PERMISSION_DENIED`.
11. **Arbitrary `site_config` Key Injection**: Admin or visitor writes `/site_config/private_keys` -> Rejected by allowlist (`global`, `homepage`, `about`, `process`, `navigation`, `seo`, `legal`).
12. **Public Media Library Write/Delete**: Non-admin user writes or deletes `/media/{mediaId}` -> `PERMISSION_DENIED`.
