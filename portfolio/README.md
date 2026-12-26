# Full Stack Developer Portfolio | @may786

A collection of runnable, AI-assisted portfolio projects demonstrating frontend and backend development, databases, secure authentication, API design, and problem solving. Each project is independent of the rest of this repository.

## Featured projects

| Project | Technology | What it demonstrates | Tests |
| --- | --- | --- | --- |
| [StockFlow POS](stockflow-pos/) | Node.js, SQLite, JavaScript | Inventory, stock alerts, sales, transactional checkout | 4 |
| [IssueDesk](issue-desk/) | Python, SQLite, JavaScript | Ticket creation and state transitions, search, pagination, optimistic concurrency | 5 |
| [Secure Auth Lab](secure-auth-lab/) | TypeScript, Node.js, SQLite | Salted password hashing, sessions, CSRF protection, authorization, throttling | 6 |
| [Bookwise Scheduler](bookwise-scheduler/) | Python, SQLite, JavaScript | Room reservations, atomic conflict detection, cancellation, date-based scheduling | 7 |
| [Developer Challenges](developer-challenges/) | JavaScript, SQL | 10 algorithms and backend utilities, 2 SQL problems, additional exercises | 11 |

**33 automated tests passed locally** using Node.js 24 and Python 3.12.

## Run locally

- StockFlow POS: `npm start` (port 3000)
- IssueDesk: `python server.py` (port 8000)
- Secure Auth Lab: `npm start` (port 3002)
- Bookwise Scheduler: `python server.py` (port 8001)
- Developer Challenges: `npm test`

Run commands from the relevant project folder. These are local educational demos; do not deploy them publicly without production hardening. The authentication demo uses local HTTP and is not a production identity system.

## Interview preparation

- Trace an HTTP request from the UI to the service and its database.
- Explain the checkout rollback, ticket version checks, and booking conflict transactions.
- Discuss authentication vs authorization, password hashing, session expiry, CSRF and XSS.
- Solve exercises without looking at the provided solutions, write tests and explain complexity.
- Implement the extension exercises under each README.

[Profile introduction](PROFILE_README.md) — ready to copy into the special profile repository `may786/may786` when it is created.

These are AI-assisted learning artifacts. Review and extend them before discussing the projects in interviews. No claims of independent professional or production experience are made.
