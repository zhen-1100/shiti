import gzip
import hashlib
import json
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/local"
DATABASE = Path(os.environ.get("SHITI_DB", ROOT / ".local/web/shiti.sqlite3"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, username TEXT NOT NULL, login TEXT UNIQUE NOT NULL,
  salt BLOB NOT NULL, password_hash BLOB NOT NULL, nickname TEXT NOT NULL,
  avatar INTEGER DEFAULT 0, avatarImage TEXT, createdAt INTEGER NOT NULL,
  elapsed INTEGER DEFAULT 0, target TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id TEXT REFERENCES users ON DELETE CASCADE, expires INTEGER
);
CREATE TABLE IF NOT EXISTS bank_version (digest TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS papers (id TEXT PRIMARY KEY, name TEXT, topic TEXT);
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY, paper TEXT REFERENCES papers ON DELETE CASCADE,
  year INTEGER, number INTEGER, payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS questions_paper ON questions(paper);
CREATE TABLE IF NOT EXISTS chapters (subject TEXT, name TEXT, ids TEXT);
CREATE TABLE IF NOT EXISTS learning (
  user_id TEXT REFERENCES users ON DELETE CASCADE, category TEXT, item TEXT, payload TEXT,
  PRIMARY KEY(user_id,category,item)
);
"""


@contextmanager
def connection():
    # 每个请求独占一个连接。FastAPI 可能在不同工作线程中依次执行查询和清理。
    db = sqlite3.connect(DATABASE, timeout=15, check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    try:
        with db:
            yield db
    finally:
        db.close()


def initialize():
    DATABASE.parent.mkdir(parents=True, exist_ok=True)
    with connection() as db:
        db.execute("PRAGMA journal_mode=WAL")
        db.executescript(SCHEMA)
        raw = (DATA / "1994-2026.json.gz").read_bytes()
        topics = (DATA / "topics.json.gz").read_bytes()
        digest = hashlib.sha256(raw + topics).hexdigest()
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM bank_version WHERE digest=?", (digest,)).fetchone():
            return
        db.execute("DELETE FROM papers")
        db.execute("DELETE FROM chapters")
        for bank in json.loads(gzip.decompress(raw)):
            db.execute("INSERT INTO papers VALUES (:id,:name,:topic)", bank)
            db.executemany("INSERT INTO questions VALUES (?,?,?,?,?)", (
                (q["id"], bank["id"], q["year"], q["number"], json.dumps(q, ensure_ascii=False))
                for q in bank["questions"]
            ))
        db.executemany("INSERT INTO chapters VALUES (?,?,?)", (
            (row["subject"], row["name"], json.dumps(row["ids"]))
            for row in json.loads(gzip.decompress(topics))
        ))
        db.execute("DELETE FROM bank_version")
        db.execute("INSERT INTO bank_version VALUES (?)", (digest,))


class Progress:
    def __init__(self, db, user):
        self.db = db
        self.uid = user["id"]

    def get(self, category, key, default=None):
        row = self.db.execute(
            "SELECT payload FROM learning WHERE user_id=? AND category=? AND item=?",
            (self.uid, category, key),
        ).fetchone()
        return json.loads(row[0]) if row else default

    def put(self, category, key, value):
        if value is None:
            self.db.execute("DELETE FROM learning WHERE user_id=? AND category=? AND item=?",
                            (self.uid, category, key))
        else:
            self.db.execute("INSERT OR REPLACE INTO learning VALUES (?,?,?,?)",
                            (self.uid, category, key, json.dumps(value, ensure_ascii=False)))

    def rows(self, category):
        return [(row[0], json.loads(row[1])) for row in self.db.execute(
            "SELECT item,payload FROM learning WHERE user_id=? AND category=? ORDER BY item",
            (self.uid, category),
        )]

    def export(self):
        result = {key: [v for _, v in self.rows(key)]
                  for key in ("results", "days", "bookmarks", "removed", "imported")}
        elapsed = self.db.execute("SELECT elapsed FROM users WHERE id=?", (self.uid,)).fetchone()[0]
        result.update(version="shiti/1", notes=self.rows("notes"), elapsed=elapsed)
        draft = self.get("drafts", "last")
        if draft:
            result["draft"] = draft
        return result

    def delete_bank(self, bank):
        ids = {q["id"] for q in bank["questions"]}
        for key in ids:
            for category in ("results", "bookmarks", "notes", "removed"):
                self.put(category, key, None)
            for suffix in ("/hint", "/review"):
                self.put("chats", key + suffix, None)
        if ids.intersection(self.get("drafts", "last", {}).get("ids", [])):
            self.put("drafts", "last", None)
        for date, day in self.rows("days"):
            day["ids"] = [key for key in day["ids"] if key not in ids]
            self.put("days", date, day if day["ids"] else None)
        self.put("imported", bank["id"], None)
