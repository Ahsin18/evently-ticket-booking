# Phase 3: UI Redesign, Live Testing & TDD Security/Concurrency Hardening (Gemini)

## Context
Used iteratively across frontend refinement, end-to-end local and deployment verification, and test-driven backend hardening following the pre-submission code review.

---

### Prompt 1: Frontend UI Redesign & Editorial Polish
> Redesign the React + Tailwind frontend (`App.jsx`, `style.css`) into a clean, structured editorial interface with clear visual hierarchy across event discovery, search/category filtering, seat availability badges, booking modals/tickets, and the administrator event management dashboard.

### Prompt 2: End-to-End Functional & Deployment Verification
> Verify the full user and admin workflows locally and against the deployed Render/frontend environment—testing user registration, login, JWT persistence, event creation/editing, ticket booking, booking cancellation, and error feedback states in the UI.

### Prompt 3: Enforce Startup `SECRET_KEY` & Harden JWT Validation
> Update `backend/app/security.py` so the FastAPI application fails fast at startup if `SECRET_KEY` is missing or empty rather than falling back to a hardcoded default, and enforce strict HS256 JWT header, signature, and expiration verification.

### Prompt 4: Atomic Seat Reservation, Cancellation & Duplicate Booking Prevention
> 1. Replace in-memory seat restoration during booking cancellations in `backend/app/routers/bookings.py` with an atomic SQL `UPDATE` (`seats_available + tickets`) to eliminate lost-update race conditions under concurrent requests, matching the atomic conditional `UPDATE` (`seats_available >= tickets`) used during booking.
> 2. Add a partial unique database index (`uq_active_user_event_booking` on `(user_id, event_id) WHERE status = 'confirmed'`) in `backend/app/models.py` so concurrent requests cannot create duplicate active bookings for the same user and event while still permitting re-booking after cancellation.
> 3. Catch `IntegrityError` on concurrent duplicate `event.code` inserts and return `409 Conflict`.

### Prompt 5: Explicit Admin Seeding & Event Deletion Safeguards
> 1. Remove automatic `"admin"` role assignment for the first registered user in `backend/app/routers/auth.py` so all public registrations default to `role="user"`.
> 2. Create `backend/seed_admin.py` to explicitly seed or promote administrator accounts outside the public registration flow (via CLI defaults or `ADMIN_EMAIL` / `ADMIN_PASSWORD` environment variables).
> 3. Update `DELETE /api/events/{event_id}` in `backend/app/routers/events.py` to return `409 Conflict` when bookings exist for that event instead of silently cascading deletion to customer bookings.

### Prompt 6: File-Backed Test Isolation & Expanded `pytest` Suite
> Migrate `backend/tests/test_api.py` from an in-memory SQLite database to isolated per-test file-backed SQLite databases (`tmp_path`), update test helpers to provision admin users via `seed_admin()`, and expand automated coverage to 11 integration tests verifying role enforcement, concurrency, duplicate booking prevention, explicit admin seeding, and `409` delete protection.

### Prompt 7: Pin Frontend Dependencies & Finalize Submission Documentation
> Pin all `"latest"` versions in `frontend/package.json` to exact installed versions from `package-lock.json`, verify the production Vite build (`npm run build`), archive structured AI prompt logs in `prompts/`, and update `README.md` with setup instructions, screenshots, and an honest AI usage reflection.
