# Firestore Security Specification

## 1. Data Invariants
1. Only `/site/public` may be read publicly (`get` only; `list` denied).
2. Writes to `/site/public` require a verified authenticated admin present in `/admins/{uid}` (`email_verified == true`).
3. `/private/adminSecret` is strictly non-readable (`allow get, list: if false`), immutable (`allow update, delete: if false`), and creatable only once (`!exists(...)`) with the exact expected `passHash`.
4. `/admins/{uid}` can only be created for the caller's own verified UID when `passHash` matches the expected admin `passHash` and `createdAt == request.time`.
5. `events` and `merch` arrays are strictly bounded (`<= 50` items), `videos` array is strictly bounded (`<= 20` items) with YouTube `https?://` URLs, with exact keys, max string lengths, `https?://` event URLs, non-`data:` merch image URLs, and server timestamp `updatedAt == request.time`.
6. All other paths default-deny (`allow read, write: if false`).

## 2. Dirty Dozen Payloads
1. Unauthenticated write to `/site/public`.
2. Signed-in non-admin write to `/site/public`.
3. Unverified email write attempt (`email_verified: false`).
4. Shadow field injection (`isVerified: true`) on `/site/public` or `/admins/{uid}`.
5. Client-forged timestamp (`updatedAt` / `createdAt` != `request.time`).
6. Oversized `events` or `merch` arrays (`> 50` items).
7. Event `url` with `javascript:` protocol instead of `http://` or `https://`.
8. Base64 `data:image/png;base64,...` blob stored in `merch[0].imageUrl`.
9. Oversized docId (`> 128` chars) or label/title (`> 120` chars).
10. Self-promotion write to `/admins/{uid}` with wrong or missing `passHash`.
11. Attempting to read or overwrite `/private/adminSecret`.
12. `list` query on `/site`, `/admins`, or `/private`.
