# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. **Strict Ownership & Email Verification**: Every document under `/users/{userId}` and its subcollections (`branches`, `nodes`, `resources`, `projects`, `dailyLogs`) can only be read, created, updated, or deleted when `request.auth != null`, `request.auth.token.email_verified == true`, `request.auth.uid == userId`, and `incoming().ownerId == request.auth.uid`.
2. **Master Gate Parent Integrity**: Every subcollection document (`branches`, `nodes`, `resources`, `projects`, `dailyLogs`) requires the parent `/users/{userId}` document to exist (`exists(...)`), and `nodes` require `branchId` to reference an existing branch owned by `userId`; `resources` require `nodeId` to reference an existing node owned by `userId`; `projects` require `branchId` to reference an existing branch owned by `userId`.
3. **Immutable Identity & Creation Timestamps**: `ownerId` and `createdAt` can never be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **Strict Key & Boundary Validation**: Every write must contain exact required keys with `hasAll` and `hasOnly`, bounded strings, valid enums, and numeric ranges (`stars` 0..5, `streakCount` 0..10000, `minutesSpent` 0..100000).
5. **URL Validation**: `StudyResource.url` must match `^https?://.+$` and `ProjectItem.githubUrl` must match `^(|https?://.+)$`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on User Profile**: Authenticated user `attacker` writes to `/users/victim` with `ownerId: "victim"`. Must return `PERMISSION_DENIED`.
2. **Owner Field Hijack**: Authenticated user `u1` writes to `/users/u1/branches/b1` with `ownerId: "u2"`. Must return `PERMISSION_DENIED`.
3. **Unverified Email Bypass**: Authenticated user with `email_verified: false` attempts to create `/users/u1`. Must return `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User `u1` creates a `SkillNode` including an unexpected field `isAdmin: true`. Must return `PERMISSION_DENIED`.
5. **ID Poisoning (1.5KB ID)**: User `u1` attempts to create `/users/u1/branches/` with a 1500-char document ID or invalid characters (`../hack`). Must return `PERMISSION_DENIED`.
6. **Client-Forged Timestamp**: User `u1` sets `createdAt` or `updatedAt` to a past timestamp instead of `request.time`. Must return `PERMISSION_DENIED`.
7. **Orphaned Node Injection**: User `u1` creates a `SkillNode` referencing a nonexistent `branchId: "missing-branch"`. Must return `PERMISSION_DENIED`.
8. **Orphaned Resource Injection**: User `u1` creates a `StudyResource` referencing a nonexistent `nodeId: "missing-node"`. Must return `PERMISSION_DENIED`.
9. **XSS / JavaScript URI in Resource**: User `u1` sets `StudyResource.url = "javascript:alert(1)"`. Must return `PERMISSION_DENIED`.
10. **Stars Range Overflow**: User `u1` sets `SkillNode.stars = 999`. Must return `PERMISSION_DENIED`.
11. **Immutable `createdAt` Mutation**: User `u1` updates `SkillNode` and alters `createdAt` or `ownerId`. Must return `PERMISSION_DENIED`.
12. **Blanket List Scraping**: User `attacker` runs a list query on `/users/victim/projects`. Must return `PERMISSION_DENIED`.
