# Security Specification — FixIt Campus

## 1. Data Invariants
1. Every report in `/reports/{reportId}` must have a valid document ID (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
2. A newly created report must start with `status == "Reported"` and `createdAt == request.time`.
3. Only the enumerated values for `location`, `category`, `urgency`, and `status` are permitted.
4. `description` must be a string between 5 and 500 characters; optional `photoDataUrl` must match a base64 image data URI and stay within 450,000 characters.
5. No extra or shadow fields are permitted (`hasAll` + `hasOnly`).
6. Updates to `/reports/{reportId}` may only modify `status` (`Reported`, `In Progress`, `Fixed`); all other fields (`location`, `description`, `category`, `urgency`, `createdAt`, `photoDataUrl`) are immutable.
7. Deletes on `/reports/{reportId}` are forbidden from clients.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Create report with shadow field `isVerified: true` -> Rejected by `hasOnly`.
2. Create report with pre-set `status: "Fixed"` -> Rejected by `status == "Reported"`.
3. Create report with forged past `createdAt` timestamp -> Rejected by `createdAt == request.time`.
4. Create report with invalid `location: "Gym"` -> Rejected by location allowlist.
5. Create report with invalid `category: "IT"` -> Rejected by category allowlist.
6. Create report with invalid `urgency: "Critical"` -> Rejected by urgency allowlist.
7. Create report with empty or 2-char `description` -> Rejected by `size() >= 5`.
8. Create report with >500 char `description` -> Rejected by `size() <= 500`.
9. Create report with `photoDataUrl` using `javascript:` or SVG scheme -> Rejected by base64 image regex.
10. Update report trying to mutate `description` or `location` alongside `status` -> Rejected by `affectedKeys().hasOnly(['status'])`.
11. Update report setting `status` to `"Deleted"` -> Rejected by status allowlist.
12. Delete any report document -> Rejected by `allow delete: if false`.
