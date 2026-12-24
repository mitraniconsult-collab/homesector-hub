"""Isolated draft intake for a future ChatGPT connector. Never dials or reads Shopify."""
import secrets
import sqlite3
import time
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

Purpose = Literal['shipping_update', 'order_confirmation', 'delivery_coordination', 'availability_update', 'callback']


class TaskDraft(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)
    order_ref: str = Field(pattern=r'^TEST-[A-Z0-9]{1,24}$')
    purpose: Purpose
    request_id: str = Field(pattern=r'^[A-Za-z0-9_-]{16,80}$')


class TaskConflict(Exception):
    pass


class DraftStore:
    def __init__(self, path, clock=time.time):
        self.path, self.clock = path, clock
        db = self._connect()
        try:
            with db:
                db.execute('''CREATE TABLE IF NOT EXISTS task_drafts (
                id TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, order_ref TEXT NOT NULL,
                purpose TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL)''')
        finally:
            db.close()

    def _connect(self):
        db = sqlite3.connect(self.path, timeout=5)
        db.row_factory = sqlite3.Row
        return db

    @staticmethod
    def _view(row):
        return {'id': row['id'], 'order_ref': row['order_ref'], 'purpose': row['purpose'],
                'status': 'draft', 'expires_at': row['expires'], 'dialed': False,
                'requires_review': True, 'environment': 'simulation'}

    def create(self, draft: TaskDraft):
        now = int(self.clock())
        db = self._connect()
        try:
            with db:
                db.execute('BEGIN IMMEDIATE')
                db.execute('DELETE FROM task_drafts WHERE expires<=?', (now,))
                existing = db.execute('SELECT * FROM task_drafts WHERE request_id=?', (draft.request_id,)).fetchone()
                if existing:
                    if (existing['order_ref'], existing['purpose']) != (draft.order_ref, draft.purpose):
                        raise TaskConflict()
                    return self._view(existing)
                if db.execute('SELECT count(*) FROM task_drafts').fetchone()[0] >= 1000:
                    raise OverflowError('draft limit')
                tid = secrets.token_hex(16)
                db.execute('INSERT INTO task_drafts VALUES(?,?,?,?,?,?)',
                           (tid, draft.request_id, draft.order_ref, draft.purpose, now, now+86400))
                return self._view(db.execute('SELECT * FROM task_drafts WHERE id=?', (tid,)).fetchone())
        finally:
            db.close()

    def get(self, tid):
        db = self._connect()
        try:
            with db:
                db.execute('DELETE FROM task_drafts WHERE expires<=?', (int(self.clock()),))
                row = db.execute('SELECT * FROM task_drafts WHERE id=?', (tid,)).fetchone()
                return self._view(row) if row else None
        finally:
            db.close()
