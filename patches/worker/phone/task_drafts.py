"""Private synthetic draft intake and review. Never dials or reads Shopify."""
import re
import secrets
import sqlite3
import time
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

Purpose = Literal['shipping_update', 'order_confirmation', 'delivery_coordination', 'availability_update', 'callback']
Decision = Literal['reviewed', 'dismissed']


class TaskDraft(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)
    order_ref: str = Field(pattern=r'^TEST-[A-Z0-9]{1,24}$')
    purpose: Purpose
    request_id: str = Field(pattern=r'^[A-Za-z0-9_-]{16,80}$')


class TaskReview(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)
    cmd: Literal['task_review']
    id: str = Field(pattern=r'^[0-9a-f]{32}$')
    value: Decision
    confirm: Literal[True]
    version: int | None = None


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
                # Additive migration; existing draft rows remain intact.
                db.execute('''CREATE TABLE IF NOT EXISTS task_reviews (
                draft_id TEXT PRIMARY KEY REFERENCES task_drafts(id) ON DELETE CASCADE,
                decision TEXT NOT NULL CHECK(decision IN ('reviewed','dismissed')),
                actor TEXT NOT NULL, reviewed_at INTEGER NOT NULL)''')
        finally:
            db.close()

    def _connect(self):
        db = sqlite3.connect(self.path, timeout=5)
        db.row_factory = sqlite3.Row
        db.execute('PRAGMA foreign_keys=ON')
        return db

    @staticmethod
    def _view(row):
        status = row['decision'] or 'draft'
        return {'id': row['id'], 'order_ref': row['order_ref'], 'purpose': row['purpose'],
                'status': status, 'expires_at': row['expires'], 'dialed': False,
                'requires_review': status == 'draft', 'environment': 'simulation'}

    @staticmethod
    def _row(db, tid):
        return db.execute('''SELECT d.*, r.decision, r.reviewed_at
            FROM task_drafts d LEFT JOIN task_reviews r ON d.id=r.draft_id WHERE d.id=?''',
            (tid,)).fetchone()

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
                    return self._view(self._row(db, existing['id']))
                if db.execute('SELECT count(*) FROM task_drafts').fetchone()[0] >= 1000:
                    raise OverflowError('draft limit')
                tid = secrets.token_hex(16)
                db.execute('INSERT INTO task_drafts VALUES(?,?,?,?,?,?)',
                           (tid, draft.request_id, draft.order_ref, draft.purpose, now, now+86400))
                return self._view(self._row(db, tid))
        finally:
            db.close()

    def get(self, tid):
        db = self._connect()
        try:
            with db:
                db.execute('DELETE FROM task_drafts WHERE expires<=?', (int(self.clock()),))
                row = self._row(db, tid)
                return self._view(row) if row else None
        finally:
            db.close()

    def list_for_review(self):
        db = self._connect()
        try:
            with db:
                db.execute('DELETE FROM task_drafts WHERE expires<=?', (int(self.clock()),))
                total = db.execute('SELECT COUNT(*) FROM task_drafts').fetchone()[0]
                pending = db.execute('''SELECT COUNT(*) FROM task_drafts d LEFT JOIN task_reviews r
                    ON d.id=r.draft_id WHERE r.draft_id IS NULL''').fetchone()[0]
                rows = db.execute('''SELECT d.*, r.decision, r.reviewed_at FROM task_drafts d
                    LEFT JOIN task_reviews r ON d.id=r.draft_id
                    ORDER BY r.decision IS NOT NULL, d.created DESC, d.id LIMIT 100''').fetchall()
                return {'total': total, 'pending': pending, 'items': [
                    dict(self._view(r), created_at=r['created'], reviewed_at=r['reviewed_at']) for r in rows]}
        finally:
            db.close()

    def review(self, tid, decision, actor):
        if decision not in ('reviewed', 'dismissed') or not re.fullmatch(r'[0-9a-f]{16}', actor):
            raise ValueError('invalid review')
        now = int(self.clock())
        db = self._connect()
        try:
            with db:
                db.execute('BEGIN IMMEDIATE')
                db.execute('DELETE FROM task_drafts WHERE expires<=?', (now,))
                row = self._row(db, tid)
                if row is None:
                    return None
                if row['decision']:
                    if row['decision'] != decision:
                        raise TaskConflict()
                    return self._view(row)
                db.execute('INSERT INTO task_reviews VALUES(?,?,?,?)', (tid, decision, actor, now))
                return self._view(self._row(db, tid))
        finally:
            db.close()
