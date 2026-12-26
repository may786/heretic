"""Booking domain service: atomic room reservations and overlap detection."""
from contextlib import closing
from datetime import datetime, timedelta, timezone
import sqlite3

class BookingError(ValueError):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status=status
def utc_minute(value):
    if not isinstance(value,str): raise BookingError("Date must be ISO UTC text")
    try:
        parsed=datetime.strptime(value,"%Y-%m-%dT%H:%MZ").replace(tzinfo=timezone.utc)
    except ValueError as e: raise BookingError("Date must use YYYY-MM-DDTHH:MMZ") from e
    if parsed.strftime("%Y-%m-%dT%H:%MZ")!=value or parsed.minute % 15:
        raise BookingError("Choose a 15-minute time boundary")
    return parsed
def interval(start,end):
    a,b=utc_minute(start),utc_minute(end)
    if not timedelta(minutes=15)<=b-a<=timedelta(hours=8): raise BookingError("Reservation length must be between 15 minutes and 8 hours")
    return a,b

class BookingStore:
    def __init__(self,path,now=None):
        self.path=path
        self.now=now or (lambda:datetime.now(timezone.utc))
        with closing(self.connect()) as db,db:
            db.executescript("""
            CREATE TABLE IF NOT EXISTS rooms(
              id INTEGER PRIMARY KEY,name TEXT UNIQUE NOT NULL,capacity INTEGER NOT NULL CHECK(capacity>0)
            );
            CREATE TABLE IF NOT EXISTS bookings(
              id INTEGER PRIMARY KEY,room_id INTEGER NOT NULL REFERENCES rooms(id),title TEXT NOT NULL,
              starts_at TEXT NOT NULL,ends_at TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled')),
              CHECK(starts_at<ends_at)
            );
            CREATE INDEX IF NOT EXISTS booking_search ON bookings(room_id,status,starts_at,ends_at);
            INSERT OR IGNORE INTO rooms(id,name,capacity) VALUES(1,'Cedar meeting room',4),(2,'Atlas boardroom',12),(3,'Horizon studio',8);
            """)
    def connect(self):
        db=sqlite3.connect(self.path,timeout=5)
        db.row_factory=sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        return db
    def rooms(self):
        with closing(self.connect()) as db:
            return [dict(row) for row in db.execute("SELECT * FROM rooms ORDER BY id")]
    def create(self,data):
        room=data.get("room_id");title=data.get("title");start=data.get("starts_at");end=data.get("ends_at")
        if type(room) is not int or room<1: raise BookingError("Invalid room ID")
        if not isinstance(title,str) or not title.strip() or len(title.strip())>120: raise BookingError("Title must be 1–120 characters")
        a,_=interval(start,end)
        if a<=self.now(): raise BookingError("Reservation must start in the future")
        with closing(self.connect()) as db,db:
            # Serialize conflict checking + insertion so concurrent requests cannot oversell a room.
            db.execute("BEGIN IMMEDIATE")
            if not db.execute("SELECT id FROM rooms WHERE id=?",(room,)).fetchone(): raise BookingError("Room not found",404)
            conflict=db.execute("""SELECT id FROM bookings WHERE room_id=? AND status='confirmed'
                AND starts_at<? AND ends_at>? LIMIT 1""",(room,end,start)).fetchone()
            if conflict: raise BookingError("Room is already booked for part of this interval",409)
            bid=db.execute("INSERT INTO bookings(room_id,title,starts_at,ends_at) VALUES(?,?,?,?)",(room,title.strip(),start,end)).lastrowid
            return dict(db.execute("SELECT * FROM bookings WHERE id=?",(bid,)).fetchone())
    def list(self,day,room=None):
        if not isinstance(day,str): raise BookingError("Date required")
        try:
            start=datetime.strptime(day,"%Y-%m-%d").replace(tzinfo=timezone.utc)
            if start.strftime("%Y-%m-%d")!=day: raise ValueError()
            end=start+timedelta(days=1)
        except (ValueError,OverflowError) as e: raise BookingError("Use YYYY-MM-DD") from e
        if room is not None and (type(room) is not int or room<1): raise BookingError("Invalid room")
        args=[end.strftime("%Y-%m-%dT%H:%MZ"),start.strftime("%Y-%m-%dT%H:%MZ")]
        sql="""SELECT b.*,r.name AS room_name FROM bookings b JOIN rooms r ON b.room_id=r.id
            WHERE b.starts_at<? AND b.ends_at>?"""
        if room is not None: sql+=" AND b.room_id=?";args.append(room)
        with closing(self.connect()) as db:
            return [dict(r) for r in db.execute(sql+" ORDER BY b.starts_at,b.id",args)]
    def cancel(self,bid):
        with closing(self.connect()) as db,db:
            outcome=db.execute("UPDATE bookings SET status='cancelled' WHERE id=? AND status='confirmed'",(bid,))
            if not outcome.rowcount:
                if not db.execute("SELECT 1 FROM bookings WHERE id=?",(bid,)).fetchone(): raise BookingError("Booking not found",404)
                raise BookingError("Booking already cancelled",409)
            return dict(db.execute("SELECT * FROM bookings WHERE id=?",(bid,)).fetchone())
