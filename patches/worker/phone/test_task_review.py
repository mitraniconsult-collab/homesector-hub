import os
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from . import api
from .task_drafts import DraftStore, TaskConflict, TaskDraft


class ReviewTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / 'task-drafts.db'
        self.now = 1800000000
        self.data = {'order_ref':'TEST-5557','purpose':'shipping_update','request_id':'request_5557_00000'}
        self.actor = 'abcd0123456789ef'

    def test_existing_database_migration_and_expiry(self):
        with sqlite3.connect(self.path) as db:
            db.execute('''CREATE TABLE task_drafts (id TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL,
                order_ref TEXT NOT NULL, purpose TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL)''')
            db.execute('INSERT INTO task_drafts VALUES(?,?,?,?,?,?)',
                ('a'*32,self.data['request_id'],self.data['order_ref'],self.data['purpose'],self.now,self.now+86400))
        store=DraftStore(self.path,lambda:self.now)
        self.assertEqual(store.list_for_review()['pending'],1)
        result=store.review('a'*32,'reviewed',self.actor)
        self.assertEqual(result['status'],'reviewed')
        self.assertFalse(result['dialed'])
        self.assertFalse(result['requires_review'])
        self.assertEqual(store.create(TaskDraft.model_validate(self.data)),result)
        self.now+=86400
        self.assertIsNone(store.get('a'*32))
        self.assertEqual(store.list_for_review()['total'],0)
        with sqlite3.connect(self.path) as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM task_reviews').fetchone()[0],0)

    def test_concurrent_conflicting_reviews(self):
        store=DraftStore(self.path,lambda:self.now)
        tid=store.create(TaskDraft.model_validate(self.data))['id']
        def decide(decision):
            try:
                return store.review(tid,decision,self.actor)['status']
            except TaskConflict:
                return 'conflict'
        with ThreadPoolExecutor(12) as pool:
            outcomes=list(pool.map(decide,['reviewed','dismissed']*10))
        winner=store.get(tid)['status']
        self.assertEqual(set(outcomes),{winner,'conflict'})
        self.assertEqual(store.list_for_review()['pending'],0)
        with sqlite3.connect(self.path) as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM task_reviews').fetchone()[0],1)

    def test_api_review_roles_and_disabled_modes(self):
        env={'PHONE_TASK_DRAFTS':'enabled','PHONE_TASK_REVIEW':'enabled','PHONE_TASK_TOKEN':'a'*32,'PHONE_API_TOKEN':'b'*32}
        with patch.object(api,'base',Path(self.temp.name)),patch.object(api,'mode','simulation'),patch.object(api,'demo',False),patch.dict(os.environ,env):
            with TestClient(api.app) as c:
                draft={'Authorization':'Bearer '+'a'*32}
                operator={'Authorization':'Bearer '+'b'*32,'x-phone-role':'operator','x-phone-actor':self.actor}
                viewer=dict(operator,**{'x-phone-role':'viewer'})
                made=c.post('/api/phone/tasks/drafts',headers=draft,json=self.data).json()
                command={'cmd':'task_review','id':made['id'],'value':'reviewed','confirm':True}
                self.assertEqual(c.get('/api/phone',headers=draft).status_code,401)
                self.assertNotIn('taskDrafts',c.get('/api/phone',headers=viewer).json())
                self.assertEqual(c.post('/api/phone',headers=viewer,json=command).status_code,403)
                self.assertEqual(c.post('/api/phone',headers=operator,json=dict(command,confirm=False)).status_code,403)
                self.assertEqual(c.post('/api/phone',headers=operator,json=dict(command,value='dial_now')).status_code,400)
                self.assertEqual(c.get('/api/phone',headers=operator).json()['taskDrafts']['pending'],1)
                with patch.dict(os.environ,{'PHONE_TASK_REVIEW':'disabled'}):
                    self.assertNotIn('taskReviewReady',c.get('/api/phone',headers=operator).json())
                    self.assertEqual(c.post('/api/phone',headers=operator,json=command).status_code,404)
                with patch.object(api,'mode','pilot'):
                    self.assertEqual(c.post('/api/phone',headers=operator,json=command).status_code,404)
                with patch.object(api,'demo',True):
                    self.assertFalse(api.review_ready())
                report=c.post('/api/phone',headers=operator,json=command).json()
                self.assertEqual(report['taskDrafts']['pending'],0)
                self.assertEqual(report['taskDrafts']['items'][0]['status'],'reviewed')
                self.assertEqual(c.get('/api/phone/tasks/drafts/'+made['id'],headers=draft).json()['status'],'reviewed')
                self.assertEqual(c.post('/api/phone',headers=operator,json=command).status_code,200)
                self.assertEqual(c.post('/api/phone',headers=operator,json=dict(command,value='dismissed')).status_code,409)
                self.assertEqual(api.service.report('admin')['jobs'],[])
