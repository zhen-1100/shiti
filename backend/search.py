import math
import sqlite3
from collections import Counter
from contextlib import closing
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse

from .library import INDEX, LIBRARY, PAIR, words

Mode = Literal["bm25", "vector", "hybrid", "rerank"]


def catalog():
    if not INDEX.exists():
        return []
    with closing(sqlite3.connect(INDEX)) as db:
        db.row_factory = sqlite3.Row
        return [dict(row) for row in db.execute("""
            SELECT b.*,count(*) AS chunks FROM books b JOIN chunks c ON b.id=c.book
            GROUP BY b.id ORDER BY b.title
        """)]


def retrieve(query: str, mode: Mode = "rerank", book: str = "", limit: int = 4):
    if not INDEX.exists():
        return []
    counts = Counter(words(query))
    with closing(sqlite3.connect(INDEX)) as db:
        db.row_factory = sqlite3.Row
        terms = []
        vector = Counter()
        for term, freq in counts.most_common(160):
            row = db.execute("SELECT idf,entries FROM vectors WHERE term=?", (term,)).fetchone()
            if not row:
                continue
            weight = row[0] * (1 + math.log(freq))
            terms.append((weight, term))
            if mode != "bm25":
                for idx, value in PAIR.iter_unpack(row[1]):
                    vector[idx] += weight * value
        if not terms:
            return []
        ranks = Counter()
        if mode != "vector":
            expr = " OR ".join('"' + term + '"' for _,term in sorted(terms,reverse=True)[:45])
            hits = db.execute("SELECT rowid FROM terms WHERE terms MATCH ? ORDER BY rank LIMIT 120",
                              (expr,)) if not book else db.execute(
                """SELECT terms.rowid FROM terms JOIN chunks ON terms.rowid=chunks.id
                   WHERE terms MATCH ? AND book=? ORDER BY rank LIMIT 120""", (expr,book))
            for rank, row in enumerate(hits):
                ranks[row[0]] += 1 / (32 + rank)
        if book:
            valid = {r[0] for r in db.execute("SELECT id FROM chunks WHERE book=?", (book,))}
            vector = Counter({i:v for i,v in vector.items() if i in valid})
        for rank,(idx,_) in enumerate(vector.most_common(120)):
            ranks[idx] += 1 / (32 + rank)
        candidates = []
        for idx,score in ranks.most_common(32):
            row = dict(db.execute("""SELECT c.*,b.title FROM chunks c JOIN books b ON b.id=c.book
                                     WHERE c.id=?""", (idx,)).fetchone())
            if mode == "rerank":
                # Reward long contiguous phrases and matches in chapter headings.
                text = row["body"]
                matched = sum(w for w,t in terms if t in text)
                heading = sum(w for w,t in terms if t in row["chapter"])
                phrases = sum(query[i:i+4] in text for i in range(len(query)-3))
                score *= 1 + (matched + 2*heading + 10*phrases) / sum(w for w,_ in terms)
            candidates.append((score,row))
        results = []
        seen = set()
        for _,row in sorted(candidates,key=lambda x:-x[0]):
            page = (row["book"],row["page"])
            if page in seen:
                continue
            results.append(row)
            seen.add(page)
            if len(results) == limit:
                break
        return results


def router(account):
    def logged_in(user=Depends(account)):
        if not user:
            raise HTTPException(401, "请登录后查阅教材。")

    api = APIRouter(prefix="/api/library", dependencies=[Depends(logged_in)])

    @api.get("")
    def list_books():
        return catalog()

    @api.get("/search")
    def search(q: str = Query(min_length=2,max_length=900), mode: Mode = "rerank", book: str = ""):
        return retrieve(q,mode,book)

    @api.get("/pdf/{key}")
    def pdf(key: str):
        if not any(key == item["id"] for item in catalog()):
            raise HTTPException(404,"未找到教材。")
        return FileResponse(LIBRARY / (key+".pdf"),media_type="application/pdf")

    return api
