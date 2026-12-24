"""Render the user's local yearly papers for an offline reader. No network calls."""
from pathlib import Path
import json
import sys
import pypdfium2 as pdf

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'public' / 'papers'
DEST.mkdir(exist_ok=True,parents=True)


def sources(base):
    for year in range(1994,2024):
        originals = [p for p in base.rglob(str(year)+'*.pdf') if '原卷' in str(p.parent)]
        keys = list(base.rglob(str(year)+'*解析.pdf'))
        assert len(originals)==len(keys)==1
        yield year,[('原卷',originals[0]),('解析',keys[0])]
    yield 2024,[(name+'版',next(base.rglob('【'+name+'】*2024*.pdf'))) for name in ['徐琦','海文','文都']]
    yield 2025,[('回忆版',next(base.rglob('2025年*.pdf'))),('宏医解析',next(base.rglob('【宏医】*.pdf')))]
    yield 2026,[('试题与答案',next(base.rglob('26考研*.pdf')))]


def render(year,idx,source):
    with pdf.PdfDocument(source) as doc:
        folder=DEST / str(year) / str(idx)
        folder.mkdir(exist_ok=True,parents=True)
        for n in range(len(doc)):
            target=folder/f'{n+1}.webp'
            if target.exists() and target.stat().st_size>0:
                continue
            page=doc[n]
            bitmap=page.render(scale=1340/page.get_width())
            image=bitmap.to_pil()
            image.save(target,'WEBP',quality=76,method=1)
            bitmap.close()
            page.close()
        return len(doc)


def build(base):
    data={}
    for year,items in sources(base):
        data[year]=[dict(label=label,pages=render(year,i,f),source=f.name) for i,(label,f) in enumerate(items)]
        print(year,'complete',flush=True)
    path=ROOT/'src/local/reader.json'
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')


if __name__=='__main__':
    build(Path(sys.argv[1]))
