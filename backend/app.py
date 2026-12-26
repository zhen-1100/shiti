import hashlib
import json
import re
import secrets
import sqlite3
import time
import uuid
from contextlib import asynccontextmanager
from datetime import date
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, model_validator
from starlette.middleware.gzip import GZipMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .search import router
from .database import ROOT, Progress, connection, initialize


@asynccontextmanager
async def lifespan(app):
    initialize()
    yield


app = FastAPI(title="拾题本地服务", lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=2048, compresslevel=3)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])
COOKIE = "shiti_session"
LIFETIME = 30 * 86400


@app.middleware("http")
async def local_requests(request: Request, call_next):
    origin = request.headers.get("origin")
    if request.method != "GET" and origin and origin != str(request.base_url).rstrip("/"):
        return JSONResponse({"detail": "请从拾题本地页面访问。"}, 403)
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


def transaction(request: Request):
    with connection() as db:
        db.execute("BEGIN" if request.method == "GET" else "BEGIN IMMEDIATE")
        yield db


def token_key(request):
    return hashlib.sha256(request.cookies.get(COOKIE, "").encode()).hexdigest()


def account(request: Request, db=Depends(transaction, scope="function")):
    return db.execute(
        """SELECT id,username,nickname,avatar,avatarImage,createdAt,elapsed,target
           FROM users JOIN sessions ON users.id=sessions.user_id WHERE token=? AND expires>?""",
        (token_key(request), time.time()),
    ).fetchone()


def progress(request: Request, db=Depends(transaction, scope="function"), user=Depends(account)):
    if not user or request.headers.get("x-shiti-user") != user["id"]:
        raise HTTPException(401, "登录状态已变化，请刷新页面。")
    return Progress(db, user)


class Credentials(BaseModel):
    username: str
    password: str = Field(min_length=6, max_length=128)


@app.get("/api/session")
def session(user=Depends(account)):
    return dict(user) if user else None


@app.post("/api/auth/{action}")
def authenticate(action: Literal["login", "register"], data: Credentials,
                 request: Request, response: Response, db=Depends(transaction, scope="function")):
    name = data.username.strip()
    if not re.fullmatch(r"\S{2,32}", name):
        raise HTTPException(400, "账号需为 2–32 个字符，不能包含空格。")
    row = db.execute("SELECT * FROM users WHERE login=?", (name.casefold(),)).fetchone()
    salt = row["salt"] if row else secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", data.password.encode(), salt, 600000)
    if action == "register":
        if row:
            raise HTTPException(409, "该账号已被注册，请直接登录或更换账号名。")
        uid = str(uuid.uuid4())
        db.execute("""INSERT INTO users(id,username,login,salt,password_hash,nickname,createdAt)
                      VALUES (?,?,?,?,?,?,?)""",
                   (uid, name, name.casefold(), salt, digest, name, int(time.time()*1000)))
    else:
        if not row or not secrets.compare_digest(row["password_hash"], digest):
            raise HTTPException(401, "账号或密码错误。")
        uid = row["id"]
    token = secrets.token_urlsafe(32)
    db.execute("DELETE FROM sessions WHERE token=? OR expires<=?", (token_key(request), time.time()))
    db.execute("INSERT INTO sessions VALUES (?,?,?)",
               (hashlib.sha256(token.encode()).hexdigest(), uid, int(time.time()) + LIFETIME))
    response.set_cookie(COOKIE, token, max_age=LIFETIME, httponly=True, samesite="strict", path="/api")


@app.post("/api/logout")
def logout(request: Request, response: Response, store=Depends(progress)):
    store.db.execute("DELETE FROM sessions WHERE token=?", (token_key(request),))
    response.delete_cookie(COOKIE, path="/api")


class Profile(BaseModel):
    nickname: str = Field(max_length=32)
    avatar: int = Field(ge=0, le=5)
    avatarImage: str | None = Field(default=None, max_length=200000,
                                     pattern=r"^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$")


@app.post("/api/profile")
def save_profile(data: Profile, store=Depends(progress)):
    if not data.nickname.strip():
        raise HTTPException(400, "昵称不能为空。")
    store.db.execute("UPDATE users SET nickname=?,avatar=?,avatarImage=? WHERE id=?",
                     (data.nickname.strip(), data.avatar, data.avatarImage, store.uid))


@app.post("/api/delete-account")
def delete_account(data: dict, response: Response, store=Depends(progress), user=Depends(account)):
    if data.get("username") != user["username"]:
        raise HTTPException(400, "输入的账号名不一致。")
    store.db.execute("DELETE FROM users WHERE id=?", (store.uid,))
    response.delete_cookie(COOKIE, path="/api")


@app.get("/api/bank")
def bank(db=Depends(transaction, scope="function")):
    papers = {r["id"]: dict(r, questions=[]) for r in db.execute("SELECT * FROM papers ORDER BY rowid")}
    for row in db.execute("SELECT paper,payload FROM questions ORDER BY rowid"):
        papers[row["paper"]]["questions"].append(json.loads(row["payload"]))
    chapters = [dict(r, ids=json.loads(r["ids"])) for r in db.execute("SELECT * FROM chapters ORDER BY rowid")]
    return JSONResponse({"annual": list(papers.values()), "mapping": chapters})


@app.get("/api/progress")
def read_progress(store=Depends(progress)):
    return JSONResponse(store.export())


class Answer(BaseModel):
    id: str
    picks: list[int] = Field(min_length=1, max_length=7)


class Submission(BaseModel):
    items: list[Answer]
    draft: dict | None = None
    requestId: uuid.UUID


@app.post("/api/answers")
def submit(data: Submission, store=Depends(progress)):
    key = str(data.requestId)
    previous = store.get("receipts", key)
    if previous:
        return previous
    today = date.today().isoformat()
    day = store.get("days", today, {"date": today, "ids": []})
    records = {}
    for item in data.items:
        qid = item.id
        if qid.startswith("local-"):
            custom = store.get("imported", qid.rsplit("-", 1)[0], {})
            q = next((q for q in custom.get("questions", []) if q["id"] == qid), None)
        else:
            row = store.db.execute("SELECT payload FROM questions WHERE id=?", (qid,)).fetchone()
            q = json.loads(row[0]) if row else None
        if not q or qid in records or any(i < 0 or i >= len(q["choices"]) for i in item.picks):
            raise HTTPException(400, "题号或选项无效。")
        passed = sorted(item.picks) == sorted(q["correct"])
        old = store.get("results", qid, {})
        records[qid] = dict(id=qid, attempts=old.get("attempts", 0)+1,
                            passes=old.get("passes", 0)+int(passed),
                            lastCorrect=passed, at=int(time.time()*1000))
        store.put("results", qid, records[qid])
        store.put("removed", qid, None)
        if qid not in day["ids"]:
            day["ids"].append(qid)
    if records:
        store.put("days", today, day)
    store.put("drafts", "last", data.draft)
    result = {"records": records, "days": {today: day["ids"]} if records else {}}
    store.put("receipts", key, result)
    store.db.execute("""DELETE FROM learning WHERE rowid IN
        (SELECT rowid FROM learning WHERE user_id=? AND category='receipts'
         ORDER BY rowid DESC LIMIT -1 OFFSET 32)""", (store.uid,))
    return result


class Change(BaseModel):
    key: str
    value: dict | str | None = None


@app.post("/api/save/{category}")
def save(category: Literal["bookmarks", "removed", "drafts", "chats", "imported"],
         change: Change, store=Depends(progress)):
    key, value = change.key, change.value
    if category in ("bookmarks", "removed"):
        if value is not None and value != key:
            raise HTTPException(400, "题号不一致。")
    elif value is not None and not isinstance(value, dict):
        raise HTTPException(400, "数据格式错误。")
    if category == "imported":
        if value is None:
            custom = store.get(category, key)
            if not custom:
                raise HTTPException(404, "找不到自定义题库。")
            return store.delete_bank(custom)
        validate_bank(value)
        if key != value["id"] or store.get(category, key):
            raise HTTPException(409, "题库编号冲突。")
    store.put(category, key, value)


def validate_bank(bank):
    key = bank.get("id", "")
    if not re.fullmatch(r"local-[\w-]+", key) or not bank.get("questions") or any(
        q["id"] != f"{key}-{i}" or not q["correct"] or not q["choices"]
        for i, q in enumerate(bank["questions"])
    ):
        raise HTTPException(400, "自定义题库格式错误。")


@app.get("/api/chat")
def chat(key: str, store=Depends(progress)):
    return store.get("chats", key)


class Settings(BaseModel):
    seconds: int = Field(default=0, ge=0, le=86400)
    target: str | None = Field(default=None, max_length=10)


@app.post("/api/settings")
def settings(data: Settings, store=Depends(progress)):
    store.db.execute("UPDATE users SET elapsed=elapsed+?, target=coalesce(?,target) WHERE id=?",
                     (data.seconds, data.target, store.uid))


class SavedResult(BaseModel):
    id: str
    attempts: int = Field(ge=0)
    passes: int = Field(ge=0)
    lastCorrect: bool
    at: int = Field(ge=0)

    @model_validator(mode="after")
    def check_passes(self):
        if self.passes > self.attempts:
            raise ValueError("正确次数超过作答次数")
        return self


class StudyDay(BaseModel):
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    ids: list[str]


class Backup(BaseModel):
    version: Literal["shiti/1"]
    elapsed: int = Field(ge=0)
    results: list[SavedResult]
    days: list[StudyDay]
    imported: list[dict]
    bookmarks: list[str]
    removed: list[str] = []
    notes: list[tuple[str, str]]
    draft: dict | None = None


@app.post("/api/restore")
def restore(data: Backup, store=Depends(progress)):
    try:
        if data.draft is not None:
            ids = data.draft.get("ids")
            index = data.draft.get("index")
            if not isinstance(ids, list) or not isinstance(index, int) or not 0 <= index < len(ids):
                raise HTTPException(400, "备份中的答题进度无效。")
        for bank in data.imported:
            validate_bank(bank)
        store.db.execute("DELETE FROM learning WHERE user_id=? AND category!='chats'", (store.uid,))
        store.db.execute("UPDATE users SET elapsed=? WHERE id=?", (data.elapsed, store.uid))
        for category in ("results", "days", "imported"):
            seen = set()
            for entry in getattr(data, category):
                row = entry if category == "imported" else entry.model_dump()
                key = row["date" if category == "days" else "id"]
                if key in seen:
                    raise HTTPException(400, "备份存在重复记录。")
                seen.add(key)
                store.put(category, key, row)
        for category in ("bookmarks", "removed"):
            for key in getattr(data, category):
                store.put(category, key, key)
        for key, note in data.notes:
            store.put("notes", key, note)
        store.put("drafts", "last", data.draft)
    except (KeyError, TypeError, sqlite3.IntegrityError):
        raise HTTPException(400, "备份内容无效。")


app.include_router(router(account))
app.mount("/", StaticFiles(directory=ROOT / ".local/web/dist", html=True, check_dir=False))
