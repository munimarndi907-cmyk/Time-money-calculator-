# Security Specification — Time Money Calculator

## 1. Data Invariants
1. **Strict Owner Isolation**: A user can only read, create, update, or delete their own `/users/{userId}` document and `/users/{userId}/records/{recordId}` documents where `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **Immutable Ownership & Creation Time**: `ownerId` and `createdAt` can never be altered after document creation.
3. **Server Timestamp Integrity**: `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on both creation and update.
4. **Strict Field Allowlist**: No undeclared/shadow fields may exist on either `UserSettings` or `WorkRecord`.
5. **Bounded Numeric & String Values**: `durationSeconds` is strictly between `1` and `86400`; `hourlyRate` is between `0` and `1000000`; `totalEarned` is between `0` and `24000000`; `note` strings are capped (`120` chars on settings, `160` chars on records).
6. **Path ID Hardening**: Single-document operations validate `{userId}` and `{recordId}` with `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
7. **PII Avoidance**: Neither collection stores email, phone, or physical address fields.
8. **Secure List Queries**: `allow list` on `/users/{userId}/records` strictly validates `request.auth.uid == userId && resource.data.ownerId == request.auth.uid`.

## 2. The Dirty Dozen Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated read** of `/users/alice/records/rec1`.
2. **Cross-user read** of `/users/bob/records/rec1` by authenticated user `alice`.
3. **Cross-user write** setting `ownerId: "bob"` inside `/users/alice/records/rec1`.
4. **Unverified email write** where `request.auth.token.email_verified == false`.
5. **Shadow field injection** adding `"isAdmin": true` or `"bonus": 9999` on record create.
6. **Shadow update** adding `"verified": true` on record update.
7. **Immutable field mutation** altering `ownerId` or `createdAt` on update.
8. **Client timestamp spoofing** setting `createdAt` or `updatedAt` to a past/future timestamp instead of `request.time`.
9. **Resource poisoning (note)** submitting a 500-character `note` on a work record.
10. **Path ID poisoning** using a 200-character or special-character document ID.
11. **Invalid numeric range** setting `durationSeconds: -100`, `durationSeconds: 999999`, or `hourlyRate: -50`.
12. **Blanket list / cross-owner list** attempting to list `/users/bob/records` as `alice` or `/users` root collection.
