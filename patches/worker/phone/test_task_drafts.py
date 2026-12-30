import os
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from . import api
from .task_drafts import DraftStore, TaskDraft, TaskConflict


class DraftTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.now = 1800000000
        self.store = DraftStore(Path(self.temp.name) / 'drafts.db', lambda: self.now)
        self.data = {'order_ref': 'TEST-001', 'purpose': 'shipping_update', 'request_id': 'req_1234567890123456'}

    def test_persistent_concurrent_idempotency(self):
        draft = TaskDraft.model_validate(self.data)
        with ThreadPoolExecutor(8) as pool:
            results = list(pool.map(lambda _: self.store.create(draft), range(20)))
        self.assertEqual(len({r['id'] for r in results}), 1)
        tid = results[0]['id']
        self.assertEqual(DraftStore(self.store.path, lambda: self.now).get(tid), results[0])
        self.assertFalse(results[0]['dialed'])
        with self.assertRaises(TaskConflict):
            self.store.create(TaskDraft.model_validate(dict(self.data, purpose='callback')))
        self.now += 86400
        self.assertIsNone(self.store.get(tid))

    def test_api_security_and_scope(self):
        with patch.object(api, 'base', Path(self.temp.name)), patch.object(api, 'mode', 'simulation'), \
             patch.object(api, 'demo', False), patch.dict(os.environ, {'PHONE_TASK_DRAFTS':'enabled', 'PHONE_TASK_TOKEN':'a'*32, 'PHONE_API_TOKEN':'b'*32}):
            with TestClient(api.app) as c:
                url = '/api/phone/tasks/drafts'
                hdr = {'Authorization': 'Bearer '+'a'*32}
                self.assertEqual(c.post(url, json=self.data).status_code, 401)
                self.assertEqual(c.post(url, headers={'Authorization':'Bearer '+'b'*32}, json=self.data).status_code, 401)
                for invalid in [dict(self.data, order_ref='#5557'), dict(self.data, phone='+359123456789'), dict(self.data, purpose='arbitrary instruction')]:
                    self.assertEqual(c.post(url, headers=hdr, json=invalid).status_code, 400)
                res = c.post(url, headers=hdr, json=self.data)
                self.assertEqual(res.status_code, 200)
                self.assertEqual(c.get(url+'/'+res.json()['id'], headers=hdr).json(), res.json())
                self.assertEqual(c.post(url, headers=hdr, json=dict(self.data,purpose='callback')).status_code, 409)
                with patch.object(api, 'mode', 'pilot'):
                    self.assertEqual(c.post(url, headers=hdr, json=self.data).status_code, 404)
                with patch.object(api, 'demo', True):
                    self.assertEqual(c.post(url, headers=hdr, json=self.data).status_code, 404)
                with patch.dict(os.environ, {'PHONE_TASK_DRAFTS':'disabled'}):
                    self.assertEqual(c.post(url, headers=hdr, json=self.data).status_code, 404)
                self.assertEqual(api.service.report('admin')['jobs'], [])


if __name__ == '__main__':
    unittest.main()
