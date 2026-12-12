# Event Ticket Booking System

A basic working full-stack implementation of the Incubyte Event Ticket Booking assessment using **FastAPI + SQLite + React + Vite**.

## Implemented features

- Register and log in with hashed passwords and JWT bearer tokens.
- Persistent SQLite database for users, events, and bookings.
- First account registered in a fresh database is the demo admin; later accounts are normal users.
- Admin-only create, update, delete, and add-seats operations.
- Upcoming event listing and search by name/code, venue, category, date range, and price range.
- Book one or more tickets; validates positive whole-number counts, availability, and event start time.
- Successful bookings store the user, event, ticket count, total price, booking time, and status.
- Users can see their bookings and cancel only their own confirmed bookings before the event starts.
- Cancellation restores the booked seats; repeated cancellation is rejected.
- React UI includes auth, event search, booking, booking history, and admin controls.
- API tests cover authentication, roles, event management, booking validation, cancellation, and seat restoration.

## Requirements

- Python 3.10+
- Node.js 18+ and npm

## Start backend (terminal 1)

```bash
cd backend
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Backend: http://127.0.0.1:8000  
Interactive API docs: http://127.0.0.1:8000/docs

SQLite database `event_booking.db` is created automatically in the backend directory. Set `SECRET_KEY` to a long random value before deployment. Set `DATABASE_URL` to use another SQLAlchemy-supported database.

## Start frontend (terminal 2)

```bash
cd frontend
npm install
npm run dev
```

Open the local Vite URL printed in the terminal (normally http://localhost:5173). To use a different backend URL, set `VITE_API_URL` before running Vite.

## Run backend tests

```bash
cd backend
pytest -q
```

Tests use a temporary in-memory SQLite database and do not modify the application's local database.

## API routes

| Method | Route | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Signed-in user |
| GET | `/api/events` | Signed-in user |
| GET | `/api/events/search` | Signed-in user |
| POST | `/api/events` | Admin |
| PUT | `/api/events/{id}` | Admin |
| DELETE | `/api/events/{id}` | Admin |
| POST | `/api/events/{id}/add-seats` | Admin |
| POST | `/api/events/{id}/book` | Signed-in user |
| GET | `/api/bookings/me` | Signed-in user |
| POST | `/api/bookings/{id}/cancel` | Booking owner |

## Notes and limitations

This is a basic functioning assessment project, not a production ticketing platform. SQLite is adequate for local development; for high-traffic ticket sales, use PostgreSQL and add migrations, rate limiting, email verification, audit logging, and more extensive concurrent-load tests. The first-user-admin rule is a development convenience and should be replaced with controlled admin provisioning in a real deployment. Deleting an event also deletes its related booking history in this starter.

## My AI Usage

ChatGPT assisted with initial implementation, wiring, and test-case scaffolding. Review the code, understand each business rule, and update this section with your own reflection. Add genuine, unedited AI conversation exports to `prompts/`; do not use this README as a substitute for the required exports.

## Assessment submission checklist

- Create a fresh Git repository and make meaningful commits yourself.
- Include genuine AI chat exports in `prompts/`.
- Add screenshots of the running application and a test report.
- Be prepared to explain the code and the changes you make.
