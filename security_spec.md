# Security Specification & Red-Team Payloads — AJ MoneyPro Cloud Backup

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}` and its subcollections (`appConfig`, `accounts`, `categories`, `transactions`, `budgets`, `savingsGoals`, `debts`, `recurring`, `snapshots`) is readable and writable **only** when `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`.
2. **Master Gate & Owner Integrity**: Every subcollection document must declare `ownerId == userId == request.auth.uid`, and its `id` field must equal the document ID path variable and pass `isValidId(id)`.
3. **Immutable Ownership & Creation Timestamps**: `ownerId` (`uid` on `/users/{userId}`) and `serverCreatedAt` cannot be modified after document creation.
4. **Server Timestamp Integrity**: `serverUpdatedAt` (and `serverCreatedAt` on create) must equal `request.time`, rejecting forged client timestamps.
5. **Strict Key & Size Bounds**: Every `create` validates exact `keys().hasAll(...) && keys().hasOnly(...)`; every `update` enforces `isValid[Entity](incoming())` plus `affectedKeys().hasOnly(...)`; every string and array enforces explicit max size limits.
6. **PII Isolation**: User email, displayName, and photoUrl live only in `/users/{userId}`, never in any publicly readable collection, and `allow list` is explicitly denied on `/users/{userId}` and strictly scoped to `resource.data.ownerId == request.auth.uid` on subcollections.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)
1. **Unauthenticated Read/Write**: Read `/users/alice` or write `/users/alice/transactions/tx_1` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Cross-User Profile/Data Access**: Signed in as `bob` (`email_verified: true`), read or list `/users/alice/transactions` -> `PERMISSION_DENIED`.
3. **Unverified Email Spoofing**: Signed in with `uid: 'alice'`, `email_verified: false`, write `/users/alice` -> `PERMISSION_DENIED`.
4. **OwnerId Spoofing on Create**: Signed in as `bob`, create `/users/bob/accounts/acc_1` with `ownerId: 'alice'` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Signed in as `alice`, create `/users/alice/accounts/acc_1` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Create `/users/alice/transactions/bad..id..with..spaces` or 500-char string -> `PERMISSION_DENIED` (`isValidId` rejects).
7. **Mismatching Path ID vs Field ID**: Write `/users/alice/budgets/b_1` with `data.id == 'b_2'` -> `PERMISSION_DENIED`.
8. **Update-Gap / Forged Timestamp**: Update `/users/alice/transactions/tx_1` setting `serverUpdatedAt` to an arbitrary timestamp instead of `request.time` -> `PERMISSION_DENIED`.
9. **Immutable Field Mutation**: Update `/users/alice` changing `uid` or `serverCreatedAt` -> `PERMISSION_DENIED`.
10. **Oversized String / Base64 Exhaustion**: Write `/users/alice/transactions/tx_1` with `notes` of 10,000 characters -> `PERMISSION_DENIED`.
11. **Unbounded Array Exhaustion**: Write `/users/alice/debts/debt_1` with `repayments` array containing 250 items -> `PERMISSION_DENIED`.
12. **Blanket User Enumeration (`list /users`)**: Query `collection(db, 'users')` as any signed-in user -> `PERMISSION_DENIED`.
