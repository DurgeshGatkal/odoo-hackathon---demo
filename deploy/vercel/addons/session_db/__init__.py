"""Loaded with `server_wide_modules`; it does not need to be installed.

Odoo keeps login sessions in files. On Vercel a container's disk disappears
when the container stops and is not shared between containers, so people would
be logged out at random. This keeps the sessions in PostgreSQL instead.
"""
import hashlib
import json
import logging
import time

import psycopg2

from odoo.http import session as http_session
from odoo.sql_db import db_connect
from odoo.tools import config

_logger = logging.getLogger(__name__)
IDENTIFIER_LENGTH = http_session.STORED_SESSION_BYTES


def _key(sid):
    """Only a hash is used as the key, so a row's key can't be used as a cookie."""
    return hashlib.sha256(sid.encode()).hexdigest()


class PostgresSessionStore(http_session.SessionStore):

    def __init__(self, dbname):
        # No super().__init__(): there is no folder
        self.session_cls = http_session.Session
        self.dbname = dbname
        self._run("""
            CREATE TABLE IF NOT EXISTS http_session (
                key varchar PRIMARY KEY,
                identifier varchar NOT NULL,
                data text NOT NULL,
                version bigint NOT NULL
            )""")
        self._run("CREATE INDEX IF NOT EXISTS http_session_identifier_idx ON http_session (identifier)")
        # Scheduled jobs are off on Vercel, so old sessions are removed at startup
        self.vacuum()

    def _run(self, query, params=(), fetch=False):
        for attempt in range(5):
            try:
                with db_connect(self.dbname).cursor() as cr:
                    # Odoo's default level refuses two saves of one session at the same moment
                    cr.execute("SET TRANSACTION ISOLATION LEVEL READ COMMITTED")
                    # A failed query must not put session data in the log
                    cr.execute(query, params, log_exceptions=False)
                    return cr.fetchall() if fetch else None
            except (psycopg2.errors.SerializationFailure, psycopg2.errors.DeadlockDetected,
                    psycopg2.errors.UniqueViolation):
                # Two containers may start, and create the table, at the same moment
                if attempt == 4:
                    raise
                time.sleep(0.02 * (attempt + 1))

    def _load(self, sid):
        rows = self._run("SELECT data, version FROM http_session WHERE key = %s", (_key(sid),), fetch=True)
        if not rows:
            return None
        session = self.session_cls(json.loads(rows[0][0]), sid, new=False)
        session.version = rows[0][1]
        return session

    def save(self, session):
        if not self.is_valid_session_id(session.sid):
            raise ValueError('Invalid session id')
        self._run("""
            INSERT INTO http_session (key, identifier, data, version) VALUES (%s, %s, %s, %s)
            ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, version = EXCLUDED.version
        """, (_key(session.sid), session.sid[:IDENTIFIER_LENGTH], json.dumps(dict(session)), time.time_ns()))

    def delete(self, session):
        self._run("DELETE FROM http_session WHERE key = %s", (_key(session.sid),))

    def get(self, sid, *, keep_sid=False):
        if not self.is_valid_session_id(sid):
            return self.new()
        session = self._load(sid)
        if session is None:
            return self.session_cls({}, sid, new=False) if keep_sid else self.new()
        return session

    def vacuum(self, max_lifetime=http_session.SESSION_LIFETIME):
        self._run("DELETE FROM http_session WHERE version < %s", (int((time.time() - max_lifetime) * 1e9),))

    def get_missing_session_identifiers(self, identifiers):
        identifiers = set(identifiers)
        if not identifiers:
            return identifiers
        rows = self._run("SELECT DISTINCT identifier FROM http_session WHERE identifier = ANY(%s)",
                         (list(identifiers),), fetch=True)
        return identifiers - {row[0] for row in rows}

    def delete_from_identifiers(self, identifiers):
        valid = [i for i in identifiers if http_session._session_identifier_re.match(i)]
        if valid:
            self._run("DELETE FROM http_session WHERE identifier = ANY(%s)", (valid,))

    def refresh(self, sessions):
        now = time.time()
        refreshed = {}
        for session in sessions:
            sid = session.sid
            if sid in refreshed:
                continue
            session = self._load(sid)
            while session is not None and (next_sid := session.get('next_sid')):
                session = self._load(next_sid)
            if session is None:
                continue
            self.delete_old_sessions(session)
            if session.get('deletion_time', float('inf')) > now:
                refreshed[sid] = session
        return refreshed


def _session_store():
    dbname = config['db_name']
    if isinstance(dbname, (list, tuple)):
        dbname = dbname[0]
    _logger.info('HTTP sessions are stored in PostgreSQL')
    return PostgresSessionStore(dbname)


http_session._session_store = _session_store
http_session.session_store.cache_clear()
