"""Offline subject-retrieval check. No answers, hints or labels in the query."""
import gzip
import json
import statistics
import time
from collections import defaultdict

from .database import DATA
from .search import catalog, retrieve


def main():
    available = {b["title"] for b in catalog()}
    groups = defaultdict(list)
    for bank in json.loads(gzip.decompress((DATA / "1994-2026.json.gz").read_bytes())):
        for q in bank["questions"]:
            if not q.get("links"):
                continue
            subject = q["links"][0].split(" / ")[0]
            book = "生物化学与分子生物学" if subject == "生物化学" else subject
            if book in available:
                groups[book].append(q)
    if not groups:
        raise SystemExit("没有匹配的教材")
    tests = [(book, rows[i * len(rows) // 20]) for book, rows in groups.items()
             for i in range(min(20, len(rows)))]
    for mode in ("bm25", "vector", "hybrid", "rerank"):
        times = []
        ranks = []
        for book, q in tests:
            query = " ".join([q.get("context") or "", q["stem"], *q["choices"]])
            start = time.perf_counter()
            hits = retrieve(query[:900], mode)
            times.append((time.perf_counter()-start)*1000)
            ranks.append(next((i for i,r in enumerate(hits[:3],1) if r["title"] == book),0))
        print(json.dumps(dict(mode=mode, samples=len(tests), subject_top1=ranks.count(1),
                              subject_top3=sum(bool(r) for r in ranks),
                              subject_mrr3=round(statistics.mean(1/r if r else 0 for r in ranks),4),
                              median_ms=round(statistics.median(times),1))),flush=True)


if __name__ == "__main__":
    main()
