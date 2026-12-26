# IssueDesk

A full-stack support-ticket demo that addresses a common workflow problem: tracking incidents and preventing conflicting status updates.

## Features
- Search, filter and paginate tickets through a responsive browser UI.
- Create tickets with priority and description; review activity history.
- Enforced lifecycle: Open → In progress → Resolved, with reopening.
- Optimistic concurrency version numbers; stale edits return HTTP 409.
- Parameterized SQL, input validation and transactional event history.

## Run and test

Python 3.12+; standard library only.

```sh
python server.py
python -m unittest discover -s tests -v
```

Visit http://127.0.0.1:8000. The database is created locally; use `DB_PATH` and `PORT` to customize paths and ports.

## API
| Method | Route | Purpose |
|---|---|---|
| GET | /api/tickets?status=open&q=search&page=1&limit=10 | List tickets |
| POST | /api/tickets | Create |
| GET | /api/tickets/:id | Detail and activity |
| PATCH | /api/tickets/:id | Change status using current version |
| GET | /api/summary | Status counts |

Example change: `{"status":"in_progress","version":1}`. An outdated version is rejected even when the requested transition would otherwise be valid.

## Design
The UI consumes a JSON API; the domain service owns workflow and database constraints. Each request uses its own SQLite connection, and ticket updates and their activity records commit together.

This is a local development demo, not a production support system. Authentication, authorization, attachments, email, deployment security and customer data protection would need further work.

## Interview exercises
- Design role-based permissions and an assignment queue.
- Add a deadline and overdue-ticket reporting.
- Create a ticket comment API with pagination, timestamps and validation.
- Replace SQLite with PostgreSQL and explain transaction isolation tradeoffs.

AI-assisted portfolio practice: review, explain and extend the code before using it as an interview example.
