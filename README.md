# Evently — Full-Stack Event Ticket Booking System

A full-stack Event Ticket Booking System built for the Incubyte software engineering assessment using **FastAPI**, **SQLAlchemy**, **SQLite**, and **React + Vite + Tailwind CSS**.

---

## Live Deployment & Reviewer Quick-Start

> **Important Note on Live Backend Cold Starts (Render):**  
> The backend is hosted on Render's free tier, which spins down after periods of inactivity. **The first API request (such as registering, logging in, or loading events) may take up to ~50 seconds** while the server wakes up. Subsequent requests typically respond immediately.

### Reviewer Test Credentials

* **Admin Login (Pre-seeded):**
  * **Email:** `admin123@gmail.com`
  * **Password:** `admin 123`
  * *Capabilities:* Create new events, edit existing events, add seats to events, and delete events that have no active bookings.
* **Standard User Account:**
  * Click **Register** on the login screen to create any new account (all self-registered accounts are created with `role="user"`).
  * *Capabilities:* Browse upcoming events, filter by keyword/venue/category/date/price, book tickets, view booking history, and cancel confirmed bookings before an event starts.

---

## Key Features & Engineering Decisions

### 1. Security & Access Control
* **Explicit Admin Provisioning (`backend/seed_admin.py`):** Public registration does not grant admin privileges—every registered user starts as `role="user"`. Admin accounts are provisioned explicitly via `backend/seed_admin.py` using `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
* **Mandatory Startup Secret:** On startup, `backend/app/security.py` validates that `SECRET_KEY` is set and non-empty, refusing to boot with insecure hardcoded defaults.
* **Custom Password Hashing & HS256 JWTs:** Passwords are salted and hashed with **PBKDF2-HMAC-SHA256** (240,000 iterations) and verified using constant-time comparison (`hmac.compare_digest`). Stateless HS256 JWT bearer tokens enforce signature verification, algorithm checks, and expiration.

### 2. Concurrency & Data Integrity
* **Atomic Seat Reservation & Restoration:** Both ticket booking (`seats_available >= tickets`) and booking cancellation (`seats_available + tickets`) run as atomic conditional SQL `UPDATE` statements in `backend/app/routers/bookings.py`. This mitigates overselling and lost-update race conditions when multiple users book or cancel concurrently.
* **Duplicate Active Booking Prevention:** A partial unique database index (`uq_active_user_event_booking` on `(user_id, event_id) WHERE status = 'confirmed'`) blocks duplicate active bookings for the same user and event under concurrent requests, while still allowing a user to re-book after cancelling.
* **Safe Event Deletion (`409 Conflict`):** `DELETE /api/events/{id}` checks for existing bookings before deleting an event and returns `409 Conflict` if bookings exist, preventing silent loss of customer ticket history.
* **Unique Event Codes:** Duplicate `event.code` submissions (including concurrent inserts) are caught and returned cleanly as `409 Conflict`.

### 3. Event Discovery & User Workflows
* **Multi-Criteria Search (`GET /api/events/search`):** Filter upcoming events by name/code keyword, venue, category, start/end date range, and minimum/maximum ticket price.
* **Booking Validation:** Enforces positive integer ticket counts, blocks booking past events, restricts cancellation strictly to the booking owner prior to event start, and rejects duplicate cancellations.

---

## Project Structure

```text
event-ticket-booking-python-starter/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app initialization, CORS, router registration
│   │   ├── database.py          # SQLAlchemy engine, session factory, Base metadata
│   │   ├── models.py            # User, Event, Booking models + partial unique index
│   │   ├── schemas.py           # Pydantic request/response validation schemas
│   │   ├── security.py          # Startup SECRET_KEY check, PBKDF2 hashing, HS256 JWTs
│   │   ├── deps.py              # Auth & role-based dependency guards
│   │   └── routers/
│   │       ├── auth.py          # /api/auth/register, /login, /me
│   │       ├── events.py        # /api/events CRUD, search, add-seats, 409 delete guard
│   │       └── bookings.py      # Atomic booking, cancellation, /api/bookings/me
│   ├── tests/
│   │   └── test_api.py          # 11 integration & concurrency tests (file-backed SQLite)
│   ├── seed_admin.py            # Explicit admin seeding script
│   └── requirements.txt         # Backend Python dependencies
├── frontend/
│   ├── src/
│   │   ├── App.jsx              # Main UI: auth, event catalog, filters, bookings, admin panel
│   │   ├── api.js               # Fetch wrapper with JWT token handling & error parsing
│   │   ├── main.jsx             # React entry point
│   │   └── style.css            # Custom & Tailwind styles
│   └── package.json             # Pinned frontend dependencies
├── prompts/
│   ├── 01-architecture-and-review-claude.md
│   ├── 02-initial-scaffolding-chatgpt.md
│   └── 03-ui-testing-and-hardening-gemini.md
├── screenshots/                 # Application UI screenshots
└── README.md
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend API** | Python 3.10+, FastAPI, Pydantic, Uvicorn |
| **Database & ORM** | SQLAlchemy 2.x, SQLite (`event_booking.db`, overridable via `DATABASE_URL`) |
| **Authentication** | PBKDF2-HMAC-SHA256 & HS256 JWT (`backend/app/security.py`) |
| **Frontend** | React, Vite, Tailwind CSS |
| **Testing** | Pytest + FastAPI `TestClient` (isolated per-test file-backed SQLite via `tmp_path`) |

---

## Local Setup & Installation

### Prerequisites
* **Python** 3.10+
* **Node.js** 18+ and **npm**

### 1. Start the Backend (Terminal 1)

```bash
cd backend
python -m venv .venv

# Windows (PowerShell):
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
```

Set `SECRET_KEY`, seed the admin account, and launch Uvicorn:

```powershell
# Windows (PowerShell)
$env:SECRET_KEY="replace-with-a-long-random-secret-key"
python seed_admin.py
uvicorn app.main:app --reload
```

```bash
# macOS / Linux
export SECRET_KEY="replace-with-a-long-random-secret-key"
python seed_admin.py
uvicorn app.main:app --reload
```

* **Backend API:** `http://127.0.0.1:8000`
* **Interactive Swagger Docs:** `http://127.0.0.1:8000/docs`
* **Seeded Admin:** `admin123@gmail.com` / `admin 123` (customizable via `ADMIN_EMAIL` and `ADMIN_PASSWORD`)

### 2. Start the Frontend (Terminal 2)

```bash
cd frontend
npm install
npm run dev
```

* Open the local Vite URL printed in the terminal (default: `http://localhost:5173`).
* To connect the frontend to a deployed backend URL, set `VITE_API_URL` before running Vite.

---

## Running the Automated Tests

The test suite (`backend/tests/test_api.py`) runs against isolated per-test file-backed SQLite databases (`tmp_path`) so real SQLite file locking, unique indexes, and atomic SQL updates are verified without modifying local development data.

```powershell
cd backend
$env:SECRET_KEY="test-secret-key"
.\.venv\Scripts\python -m pytest -v
```

### What the 11 Tests Cover
1. Unauthenticated route rejection (`401`) and non-admin role restriction (`403`)
2. First registered user defaulting to `role="user"` and explicit admin creation via `seed_admin.py`
3. Event creation, update, deletion, seat replenishment, duplicate code rejection (`409`), and multi-criteria search
4. Blocking deletion of events that have existing bookings (`409 Conflict`)
5. Ticket booking validation (insufficient seats, past events, invalid ticket counts)
6. Booking cancellation, atomic seat restoration, owner-only enforcement, and repeated cancellation rejection
7. Duplicate active booking rejection for the same user/event and re-booking after cancellation
8. Concurrent last-seat contention (`ThreadPoolExecutor`) confirming exact seat inventory consistency

---

## API Routes

| Method | Route | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a new standard user (`role="user"`) |
| `POST` | `/api/auth/login` | Public | Authenticate and obtain a JWT bearer token |
| `GET` | `/api/auth/me` | Signed-in user | Return current user email and role |
| `GET` | `/api/events` | Signed-in user | List all upcoming events |
| `GET` | `/api/events/search` | Signed-in user | Search/filter events by keyword, venue, category, date, and price |
| `POST` | `/api/events` | Admin | Create a new event |
| `PUT` | `/api/events/{id}` | Admin | Update event details |
| `DELETE` | `/api/events/{id}` | Admin | Delete an event (returns `409` if bookings exist) |
| `POST` | `/api/events/{id}/add-seats` | Admin | Add seats to an existing event |
| `POST` | `/api/events/{id}/book` | Signed-in user | Book tickets atomically for an upcoming event |
| `GET` | `/api/bookings/me` | Signed-in user | List current user's bookings |
| `POST` | `/api/bookings/{id}/cancel` | Booking owner | Cancel a confirmed booking before event start and restore seats |

---

## Application Screenshots

### Event Discovery & Search Filters
![Event Discovery](screenshots/01-events-dashboard.png)

### Ticket Booking & Booking History
![My Bookings](screenshots/02-my-bookings.png)

### Admin Event Management Panel
![Admin Panel](screenshots/03-admin-panel.png)

---

## My AI Usage

AI assistants were used across three structured phases of the project, with prompt logs archived in `prompts/`:

1. **Architecture Planning, Troubleshooting & Code Review (Claude — `prompts/01-architecture-and-review-claude.md`):**
   Used at the start of the project to analyze the assessment specification, select and justify the FastAPI + SQLAlchemy + React stack, plan modular development, and troubleshoot local Python virtual environment and `pytest` configuration. Used again prior to submission to audit the repository for security, concurrency, data integrity, and documentation gaps.

2. **Initial Full-Stack Scaffolding & Prototype (ChatGPT — `prompts/02-initial-scaffolding-chatgpt.md`):**
   Used to generate the initial working full-stack baseline—covering FastAPI routers, SQLAlchemy models, PBKDF2-SHA256 / HS256 JWT authentication utilities, and the React + Vite + Tailwind CSS frontend—and verify baseline functional coverage.

3. **UI Redesign, Live Verification & TDD Security/Concurrency Hardening (Gemini — `prompts/03-ui-testing-and-hardening-gemini.md`):**
   Used iteratively across frontend refinement, end-to-end local and deployed testing, and test-driven backend hardening following code review:
   * **UI Polish & Live Testing:** Refined the React + Tailwind interface for clear visual hierarchy across event discovery, filtering, ticket booking, and admin management, and tested all user/admin flows end-to-end.
   * **Access Control & Explicit Admin Seeding:** Removed automatic admin promotion for the first registered user and introduced `backend/seed_admin.py` to provision admin accounts explicitly outside public registration.
   * **Startup Secret Enforcement:** Replaced the fallback `SECRET_KEY` default with strict startup validation so the server fails fast if `SECRET_KEY` is missing or empty.
   * **Concurrency & Race-Condition Protection:** Replaced in-memory seat restoration during cancellations with an atomic SQL `UPDATE` (`seats_available + tickets`) to mitigate lost-update race conditions, matching the atomic conditional `UPDATE` used during booking.
   * **Data Integrity & Conflict Handling:** Added a partial unique database index (`uq_active_user_event_booking`) to block duplicate active bookings per user and event, caught `IntegrityError` on concurrent duplicate event codes (`409 Conflict`), and blocked deletion of events that have existing bookings (`409 Conflict`).
   * **Test Isolation & Build Reproducibility:** Migrated the test suite from an in-memory database to isolated file-backed SQLite databases per test (`tmp_path`), expanded coverage to 11 automated `pytest` tests, and pinned all `frontend/package.json` dependencies to exact installed versions.

### Verification & Ownership
Every AI-assisted change was reviewed locally, verified against the automated `pytest` suite (`11 passed`), and validated with a clean production frontend build (`npm run build`).