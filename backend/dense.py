"""Optional local BGE inference and resumable textbook indexing."""
import hashlib
import os
import sqlite3
import time
from contextlib import closing
from functools import lru_cache
from importlib.util import find_spec
from threading import Lock

from .database import ROOT
from .library import INDEX, LIBRARY

MODELS = ROOT / ".local" / "models"
EMBED = MODELS / "BGE-M3-embedding-ONNX-int8"
RANK = MODELS / "BGE-reranker-v2-m3-ONNX-int8"
VECTORS = LIBRARY / "bge-m3"
INFERENCE = Lock()


def fingerprint(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


@lru_cache(maxsize=2)
def model(folder):
    import onnxruntime as ort
    from tokenizers import Tokenizer

    expected = {
        EMBED: ("a206e10e995aa2a833924bcd725ba5dd6c3425cd34bac3cf2b5677cd2a1c51d6",
                "6710678b12670bc442b99edc952c4d996ae309a7020c1fa0096dd245c2faf790"),
        RANK: ("912fc1215c2dbff6499700534bd8d31253af01573861abbfc43afd1fab6cce5d",
               "8bf8afbfd11306bd872018c53bfdf2e160a56f8edbcf49933324404791c148d3"),
    }
    if (fingerprint(folder / "model.onnx"), fingerprint(folder / "tokenizer.json")) != expected[folder]:
        raise ValueError("本地模型校验失败")
    options = ort.SessionOptions()
    options.intra_op_num_threads = 6
    options.add_session_config_entry("session.intra_op.allow_spinning", "0")
    session = ort.InferenceSession(str(folder / "model.onnx"), options, providers=["CPUExecutionProvider"])
    tokenizer = Tokenizer.from_file(str(folder / "tokenizer.json"))
    tokenizer.enable_padding(pad_id=tokenizer.token_to_id("<pad>"), pad_token="<pad>")
    tokenizer.enable_truncation(max_length=768)
    return tokenizer, session


def infer(folder, texts):
    import numpy as np

    with INFERENCE:
        tokenizer, session = model(folder)
        batch = tokenizer.encode_batch(texts)
        fields = {"input_ids": "ids", "attention_mask": "attention_mask", "token_type_ids": "type_ids"}
        data = {node.name: np.asarray([getattr(t, fields[node.name]) for t in batch], dtype=np.int64)
                for node in session.get_inputs()}
        result = session.run(None, data)[0]
    if not np.isfinite(result).all():
        raise ValueError("本地模型输出无效")
    if folder == RANK:
        return result.reshape(-1)
    vectors = result[:, 0, :] if result.ndim == 3 else result
    return vectors / np.maximum(np.linalg.norm(vectors, axis=1, keepdims=True), 1e-12)


def build():
    import numpy as np

    VECTORS.mkdir(exist_ok=True)
    key = fingerprint(INDEX)
    target = VECTORS / (key + ".npy")
    if target.exists():
        print("索引已完成", target)
        return
    with closing(sqlite3.connect(INDEX)) as db:
        rows = db.execute("SELECT id,body FROM chunks ORDER BY id").fetchall()
    if not rows or any(row[0] != i+1 for i,row in enumerate(rows)):
        raise ValueError("请先重建本机教材库")
    work = target.with_suffix(".partial")
    progress = target.with_suffix(".progress")
    start = int(progress.read_text()) if progress.exists() and work.exists() else 0
    vectors = np.lib.format.open_memmap(work, mode="r+" if start else "w+",
                                        dtype="float32", shape=(len(rows), 1024))
    then = time.monotonic()
    for offset in range(start, len(rows), 4):
        texts = [text for _, text in rows[offset:offset+4]]
        end = offset + len(texts)
        vectors[offset:end] = infer(EMBED, texts)
        if offset % 40 == 0 or end == len(rows):
            vectors.flush()
            temp = progress.with_suffix(".tmp")
            temp.write_text(str(end))
            temp.replace(progress)
            print(f"{end}/{len(rows)}  {(end-start)/(time.monotonic()-then):.3f} chunks/s", flush=True)
    del vectors
    if fingerprint(INDEX) != key:
        raise RuntimeError("教材库已更新，请重新运行建库")
    os.replace(work, target)
    progress.unlink(missing_ok=True)
    print("完成", target)


@lru_cache(maxsize=1)
def index_key(mtime, size):
    return fingerprint(INDEX)


def vector_path():
    stat = INDEX.stat()
    return VECTORS / (index_key(stat.st_mtime_ns, stat.st_size) + ".npy")


def available(folder):
    return (all(find_spec(pkg) for pkg in ("numpy", "onnxruntime", "tokenizers"))
            and (folder / "model.onnx").is_file() and (folder / "tokenizer.json").is_file())


def ready():
    return INDEX.exists() and VECTORS.exists() and vector_path().exists() and available(EMBED)


def fuse(query, lexical, valid):
    import numpy as np

    matrix = np.load(vector_path(), mmap_mode="r")
    query_vector = infer(EMBED, [query])[0]
    scores = matrix @ query_vector
    if valid is not None:
        mask = np.zeros(len(scores), dtype=bool)
        mask[np.asarray(list(valid), dtype=int) - 1] = True
        scores[~mask] = -np.inf
    top = []
    for rank, idx in enumerate(np.argsort(-scores)[:30]):
        if np.isfinite(scores[idx]):
            lexical[int(idx)+1] += 1 / (32 + rank)
            top.append(int(idx) + 1)
    return top


def rerank(query, rows):
    texts = [(query, row["body"]) for row in rows]
    scores = []
    for offset in range(0, len(texts), 4):
        scores.extend(infer(RANK, texts[offset:offset+4]))
    return [row for _, row in sorted(zip(scores, rows), key=lambda pair: -pair[0])]


if __name__ == "__main__":
    build()
