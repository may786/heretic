# Bookwise Scheduler

An appointment and shared-room booking demo focusing on transactional conflict prevention and date handling, with a responsive browser workspace.

## Run

Python 3.12+; standard library only.

```sh
python server.py
python -m unittest discover -s tests -v
```

Visit http://127.0.0.1:8001. Three fictitious meeting rooms are seeded. The browser and API explicitly use UTC. Choose a future date in the interface.

## Features
- Daily schedule with room filters and capacity display.
- Create and cancel reservations; retain cancelled bookings for history.
- Validate UTC timestamps on 15-minute boundaries.
- Detect overlap using half-open intervals: an end at 10:00 and a start at 10:00 are compatible.
- Use an immediate SQLite transaction so simultaneous reservation requests cannot reserve the same overlapping slot.
- Handle reservations that span midnight in the API.
- Unit and HTTP tests, including concurrent overlapping requests.

## API
| Method | Route | Purpose |
|---|---|---|
| GET | /api/rooms | List resources |
| GET | /api/bookings?date=2030-01-02&room=1 | Daily schedule |
| POST | /api/bookings | Create reservation |
| POST | /api/bookings/:id/cancel | Cancel reservation |

Example JSON: `{"room_id":1,"title":"Planning","starts_at":"2030-01-02T09:00Z","ends_at":"2030-01-02T10:00Z"}`. Use a future date when trying this manually.

## Trade-offs
Local demo only. The UI supports same-day appointments (the API also accepts cross-midnight ones). Production would require authentication, authorization, ownership, notifications, rooms and business-hour management, user-timezone conversion and deployment security.

## Further exercises
- Add timezone-aware input that handles daylight-saving boundaries correctly.
- Add appointment ownership and cancellation policies.
- Implement calendar export with safely encoded fields.
- Compare SQLite locking to PostgreSQL range overlap constraints.
- Add recurring reservations with a conflict-preview operation.

AI-assisted portfolio practice; review and extend before discussing in interviews.
