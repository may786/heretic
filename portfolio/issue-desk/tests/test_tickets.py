import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from tickets import TicketStore, DomainError
from server import create_server

class TicketTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.store=TicketStore(Path(self.tmp.name)/"test.db")
    def add(self,title="Cannot sign in"):
        return self.store.create({"title":title,"description":"Login form fails","priority":"high"})
    def test_state_machine_and_history(self):
        t=self.add()
        with self.assertRaises(DomainError): self.store.transition(t["id"],"resolved",1)
        t=self.store.transition(t["id"],"in_progress",1)
        t=self.store.transition(t["id"],"resolved",2)
        self.assertEqual(t["version"],3)
        self.assertEqual(len(self.store.get(t["id"])["events"]),3)
    def test_stale_update(self):
        t=self.add()
        self.store.transition(t["id"],"in_progress",1)
        with self.assertRaises(DomainError) as ex: self.store.transition(t["id"],"resolved",1)
        self.assertEqual(ex.exception.status,409)
    def test_search_paging_and_summary(self):
        self.add("One"); self.add("Two"); self.add("Three")
        self.assertEqual(self.store.list(query="One")["total"],1)
        self.assertEqual(len(self.store.list(limit=2)["items"]),2)
        self.assertEqual(self.store.list(limit=2,page=2)["total"],3)
        self.assertEqual(self.store.summary()["open"],3)
    def test_invalid_priority(self):
        with self.assertRaises(DomainError): self.store.create({"title":"X","description":"Y","priority":[]})
    def test_http_api(self):
        server=create_server(self.store,0)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        self.addCleanup(server.server_close);self.addCleanup(thread.join,2);self.addCleanup(server.shutdown)
        base=f"http://127.0.0.1:{server.server_port}"
        with urlopen(Request(base+"/api/tickets",data=json.dumps({"title":"Network","description":"Offline"}).encode(),headers={"Content-Type":"application/json"},method="POST")) as response:
            self.assertEqual(response.status,201);ticket=json.load(response)
        with urlopen(base+"/api/tickets/"+str(ticket["id"])) as response: self.assertEqual(json.load(response)["status"],"open")
        with self.assertRaises(HTTPError) as ex: urlopen(Request(base+"/api/tickets/1",data=b'{"status":"resolved","version":1}',headers={"Content-Type":"application/json"},method="PATCH"))
        self.assertEqual(ex.exception.code,409)

if __name__=="__main__": unittest.main()
