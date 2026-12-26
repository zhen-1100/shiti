"""Build the local textbook index with python -m backend.library PDF_DIRECTORY."""
import argparse
import hashlib
import json
import math
import os
import re
import shutil
import sqlite3
import subprocess
import tempfile
from collections import Counter, defaultdict
from contextlib import closing
from pathlib import Path
from struct import Struct

from .database import DATABASE, ROOT

LIBRARY = Path(os.environ.get("SHITI_LIBRARY", DATABASE.parent / "library"))
INDEX = LIBRARY / "index.sqlite3"
PAIR = Struct("<If")


def words(text):
    for token in re.findall(r"[一-鿿]+|[a-z0-9]+", text.lower()):
        if token.isascii():
            if len(token) > 1:
                yield token
        else:
            for i in range(len(token) - 1):
                yield token[i:i+2]


def split_page(raw):
    lines = [re.sub(r"(?<=[一-鿿])\s+(?=[一-鿿])", "", line.strip())
             for line in raw.splitlines() if line.strip()]
    printed = None
    heading = ""
    body = []
    for i, line in enumerate(lines):
        if i < 3 and re.fullmatch(r"\d{1,4}", line):
            printed = int(line)
        elif i < 4 and re.match(r"^第[一二三四五六七八九十百零〇\d]+[章节篇]", line) and len(line) < 45:
            heading = line
        elif not re.match(r"^本章数字资源\d*$", line):
            body.append(line)
    text = "".join(body).replace("\x00", "")
    chunks = []
    while len(text) > 560:
        cut = max(text.rfind(mark, 310, 560) for mark in "。！？；") + 1 or 520
        chunks.append(text[:cut])
        text = text[cut-65:]
    if text:
        chunks.append(text)
    return heading, printed, chunks


def extract(pdf):
    with subprocess.Popen(["node", "backend/pages.mjs", str(pdf)], cwd=ROOT,
                          stdout=subprocess.PIPE, text=True, encoding="utf8") as proc:
        for line in proc.stdout:
            yield json.loads(line)
        if proc.wait():
            raise RuntimeError(f"{pdf.name} 提取失败")


def build(folder, cache=None):
    books = sorted(folder.glob("*.pdf"))
    if not books:
        raise ValueError("目录内没有 PDF")
    LIBRARY.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=LIBRARY) as temp:
        path = Path(temp) / "index.sqlite3"
        with closing(sqlite3.connect(path)) as db:
            db.executescript("""
                CREATE TABLE books(id TEXT PRIMARY KEY,title TEXT,pages INTEGER,empty INTEGER);
                CREATE TABLE chunks(id INTEGER PRIMARY KEY,book TEXT,page INTEGER,printed INTEGER,
                                    chapter TEXT,body TEXT);
                CREATE VIRTUAL TABLE terms USING fts5(tokens);
                CREATE TABLE vectors(term TEXT PRIMARY KEY,idf REAL,entries BLOB);
            """)
            counts = Counter()
            for pdf in books:
                with pdf.open("rb") as stream:
                    key = hashlib.file_digest(stream, "sha256").hexdigest()
                if db.execute("SELECT 1 FROM books WHERE id=?", (key,)).fetchone():
                    print("跳过内容重复的教材", pdf.name, flush=True)
                    continue
                target = LIBRARY / (key + ".pdf")
                if not target.exists():
                    copy = Path(temp) / target.name
                    shutil.copyfile(pdf, copy)
                    copy.replace(target)
                chapter = ""
                pages = empty = 0
                if cache:
                    data = (cache / (pdf.stem + ".jsonl")).read_text("utf8").strip().split("\n")
                    source = map(json.loads, data)
                else:
                    source = extract(target)
                for page, raw in source:
                    if page != pages + 1:
                        raise ValueError("页码不连续")
                    pages += 1
                    heading, printed, chunks = split_page(raw)
                    chapter = heading or chapter
                    if not chunks:
                        empty += 1
                    for text in chunks:
                        tokens = list(words(chapter + " " + text))
                        if not tokens:
                            continue
                        counts.update(set(tokens))
                        row = db.execute("INSERT INTO chunks VALUES(NULL,?,?,?,?,?)",
                                         (key, page, printed, chapter, text)).lastrowid
                        db.execute("INSERT INTO terms(rowid,tokens) VALUES(?,?)", (row, " ".join(tokens)))
                if pages == empty:
                    raise ValueError(f"{pdf.name} 无可提取文字，请先 OCR")
                db.execute("INSERT INTO books VALUES(?,?,?,?)", (key, pdf.stem, pages, empty))
                print(pdf.name, pages, "空白或图像页", empty, flush=True)
            n = db.execute("SELECT count(*) FROM chunks").fetchone()[0]
            idf = {t: math.log((n+1)/(v+1))+1 for t,v in counts.items()}
            postings = defaultdict(bytearray)
            for row, text in db.execute("SELECT rowid,tokens FROM terms"):
                weights = {t: (1+math.log(v))*idf[t] for t,v in Counter(text.split()).items()}
                norm = math.sqrt(sum(w*w for w in weights.values()))
                for t,w in weights.items():
                    postings[t].extend(PAIR.pack(row,w/norm))
            db.executemany("INSERT INTO vectors VALUES(?,?,?)",
                           ((t,idf[t],blob) for t,blob in postings.items()))
            db.commit()
            print("段落", n, "词项", len(postings), flush=True)
        os.replace(path, INDEX)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    build(parser.parse_args().folder)
