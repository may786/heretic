import concurrent.futures
from datetime import datetime,timezone
import json,tempfile,threading,unittest
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from booking import BookingStore,BookingError
from server import create_server

class BookingTests(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory();self.addCleanup(tmp.cleanup)
        self.store=BookingStore(Path(tmp.name)/"schedule.db",lambda:datetime(2030,1,1,tzinfo=timezone.utc))
    def request(self,**kwargs):
        return {"room_id":1,"title":"Planning","starts_at":"2030-01-02T09:00Z","ends_at":"2030-01-02T10:00Z",**kwargs}
    def test_overlap_reserved_and_adjacent_allowed(self):
        self.store.create(self.request())
        with self.assertRaises(BookingError) as ex:self.store.create(self.request(starts_at="2030-01-02T09:30Z"))
        self.assertEqual(ex.exception.status,409)
        self.store.create(self.request(starts_at="2030-01-02T10:00Z",ends_at="2030-01-02T10:30Z"))
        self.assertEqual(len(self.store.list("2030-01-02")),2)
    def test_other_room_allowed(self):
        self.store.create(self.request());self.store.create(self.request(room_id=2))
        self.assertEqual(len(self.store.list("2030-01-02",2)),1)
    def test_cancel_releases_room(self):
        b=self.store.create(self.request());self.store.cancel(b["id"]);self.store.create(self.request())
        self.assertEqual(len(self.store.list("2030-01-02")),2)
    def test_invalid_time_and_missing_room(self):
        with self.assertRaises(BookingError):self.store.create(self.request(starts_at="2030-01-02T09:04Z"))
        with self.assertRaises(BookingError):self.store.create(self.request(starts_at="2029-01-02T09:00Z"))
        with self.assertRaises(BookingError) as e:self.store.create(self.request(room_id=9))
        self.assertEqual(e.exception.status,404)
    def test_concurrent_conflicts(self):
        def attempt(i):
            try:self.store.create(self.request(title=f"Meeting {i}"));return 201
            except BookingError as e:return e.status
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:statuses=list(pool.map(attempt,range(4)))
        self.assertEqual(sorted(statuses),[201,409,409,409])
    def test_cross_midnight_listing(self):
        self.store.create(self.request(starts_at="2030-01-02T23:30Z",ends_at="2030-01-03T00:30Z"))
        self.assertEqual(len(self.store.list("2030-01-02")),1);self.assertEqual(len(self.store.list("2030-01-03")),1)
    def test_http_api(self):
        server=create_server(self.store,0);worker=threading.Thread(target=server.serve_forever,daemon=True);worker.start()
        self.addCleanup(server.server_close);self.addCleanup(worker.join,2);self.addCleanup(server.shutdown)
        base=f"http://127.0.0.1:{server.server_port}"
        with urlopen(base+"/api/rooms") as r:self.assertEqual(len(json.load(r)),3)
        req=lambda:Request(base+"/api/bookings",data=json.dumps(self.request()).encode(),method="POST",headers={"Content-Type":"application/json"})
        with urlopen(req()) as r:self.assertEqual(r.status,201)
        with self.assertRaises(HTTPError) as ex:urlopen(req())
        self.assertEqual(ex.exception.code,409)
if __name__=="__main__":unittest.main()
