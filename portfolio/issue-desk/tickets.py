"""Ticket workflow backed by SQLite, with explicit optimistic concurrency."""
import sqlite3
from contextlib import closing

class DomainError(ValueError):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status

STATES = {"open", "in_progress", "resolved"}
TRANSITIONS = {"open": {"in_progress"}, "in_progress": {"open", "resolved"}, "resolved": {"open"}}
PRIORITIES = {"low", "normal", "high"}
def text(value, label, limit):
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > limit:
        raise DomainError(f"{label} must be 1–{limit} characters")
    return value.strip()

class TicketStore:
    def __init__(self, path):
        self.path = path
        with closing(self.connect()) as db, db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS tickets (
                    id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL,
                    priority TEXT NOT NULL CHECK(priority IN ('low','normal','high')),
                    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','resolved')),
                    version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS events (
                    id INTEGER PRIMARY KEY, ticket_id INTEGER NOT NULL REFERENCES tickets(id),
                    event TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
                CREATE INDEX IF NOT EXISTS ticket_status_index ON tickets(status,id);
            """)
    def connect(self):
        db = sqlite3.connect(self.path, timeout=5)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        return db
    def create(self, data):
        title = text(data.get("title"), "Title", 120)
        description = text(data.get("description"), "Description", 2000)
        priority = data.get("priority", "normal")
        if not isinstance(priority, str) or priority not in PRIORITIES:
            raise DomainError("Invalid priority")
        with closing(self.connect()) as db, db:
            id_ = db.execute("INSERT INTO tickets(title,description,priority) VALUES(?,?,?)",
                             (title, description, priority)).lastrowid
            db.execute("INSERT INTO events(ticket_id,event) VALUES(?,?)", (id_, "Created"))
            return dict(db.execute("SELECT * FROM tickets WHERE id=?", (id_,)).fetchone())
    def get(self, id_):
        with closing(self.connect()) as db:
            row = db.execute("SELECT * FROM tickets WHERE id=?", (id_,)).fetchone()
            if row is None: raise DomainError("Ticket not found", 404)
            result = dict(row)
            result["events"] = [dict(r) for r in db.execute(
                "SELECT event,created_at FROM events WHERE ticket_id=? ORDER BY id", (id_,))]
            return result
    def list(self, status="", query="", page=1, limit=10):
        if status and status not in STATES: raise DomainError("Invalid status")
        if type(page) is not int or type(limit) is not int or page < 1 or not 1 <= limit <= 50 or page > 100000:
            raise DomainError("Invalid pagination")
        if not isinstance(query,str) or len(query)>120: raise DomainError("Invalid search")
        where = " WHERE 1=1"; args = []
        if status: where += " AND status=?"; args.append(status)
        if query:
            escaped = query.replace("!", "!!").replace("%", "!%").replace("_", "!_")
            where += " AND (title LIKE ? ESCAPE '!' OR description LIKE ? ESCAPE '!')"
            args.extend([f"%{escaped}%"]*2)
        with closing(self.connect()) as db:
            db.execute("BEGIN")
            total = db.execute("SELECT COUNT(*) FROM tickets"+where,args).fetchone()[0]
            rows = db.execute("SELECT * FROM tickets"+where+" ORDER BY id DESC LIMIT ? OFFSET ?",
                              [*args,limit,(page-1)*limit]).fetchall()
            return {"items":[dict(r) for r in rows],"total":total,"page":page,"limit":limit}
    def transition(self, id_, status, version):
        if not isinstance(status,str) or status not in STATES or type(version) is not int or version<1:
            raise DomainError("Invalid state or version")
        with closing(self.connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row=db.execute("SELECT * FROM tickets WHERE id=?",(id_,)).fetchone()
            if row is None: raise DomainError("Ticket not found",404)
            if row["version"] != version: raise DomainError("Ticket changed; reload and retry",409)
            if status not in TRANSITIONS[row["status"]]:
                raise DomainError(f"Cannot transition {row['status']} to {status}",409)
            db.execute("UPDATE tickets SET status=?,version=version+1 WHERE id=? AND version=?",(status,id_,version))
            db.execute("INSERT INTO events(ticket_id,event) VALUES(?,?)",(id_,f"{row['status']} → {status}"))
            return dict(db.execute("SELECT * FROM tickets WHERE id=?",(id_,)).fetchone())
    def summary(self):
        with closing(self.connect()) as db:
            results={state:0 for state in STATES}
            results.update({r["status"]:r["n"] for r in db.execute("SELECT status,COUNT(*) n FROM tickets GROUP BY status")})
            return results
