# Full Stack Developer Portfolio

Hands-on, AI-assisted portfolio practice with runnable apps, source code, tests, and interview exercises. Projects are independent of the rest of this repository.

| Project | Stack | Features | Tests |
| --- | --- | --- | --- |
| [StockFlow POS](stockflow-pos/) | Node.js 24, SQLite, JavaScript | Inventory, stock alerts, sales, transactional checkout | 4 |
| [IssueDesk](issue-desk/) | Python 3.12, SQLite, JavaScript | Ticket creation and status workflow, search, pagination, optimistic concurrency | 5 |
| [Developer Challenges](developer-challenges/) | JavaScript, SQLite SQL | 10 algorithm and backend utility implementations, 2 SQL problems, additional exercises | 11 |

## Quick start
Read each project's README for setup. Run `npm start` in StockFlow, `python server.py` in IssueDesk, and `npm test` in Developer Challenges. Both apps are local development demos.

## Test verification
All 20 automated checks passed locally on Node.js 24 and Python 3.12. No production deployment or authentication is included.

## Practice plan
- Run each project and trace a request from the browser to the database.
- Extend StockFlow's checkout with idempotency and reporting.
- Add roles, assignments and comments to IssueDesk.
- Solve the additional coding challenges without consulting the implementations, then compare approaches.
- Review security, database integrity and complexity trade-offs before technical interviews.

These examples are learning artifacts, not a claim of independent professional or production experience.
