"""Extract visual references from the answer pages without treating the text layer as an answer."""
import json, re, sys
from pathlib import Path
import pypdfium2 as pdf
from PIL import Image, ImageDraw
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'.local/audit'
def read(base):
    refs={}
    for y in range(1994,2020):
        path=next(base.rglob(f'{y}*解析.pdf'))
        items=[]
        with pdf.PdfDocument(path) as doc:
            for j in range(len(doc)):
                p=doc[j]
                tp=p.get_textpage()
                s=tp.get_text_range()
                scale=1340/p.get_width()
                x0,_,_,top=p.get_bbox()
                for m in re.finditer(r'(?<!\d)(\d[\d ]{0,5})[ \t]*[.．、，,。:：]?[ \t]*([AＡ][ .]*B[ .]*C[ .]*D)',s):
                    n=int(m[1].replace(' ',''))
                    if not 1<=n<=180:continue
                    i=m.start(2)
                    if i>=tp.count_chars():continue
                    x,b,r,h=tp.get_charbox(i)
                    coords=[round((x-x0)*scale),round((top-(b+h)/2)*scale)]
                    items.append([n,j+1,*coords])
                tp.close()
                p.close()
        counters={}
        for n,j,x,b in items:
            suffix=''
            if y==2007 and n>150:
                suffix='-clinical' if n in counters else '-basic'
            counters[n]=counters.get(n,0)+1
            uid=f'306-{y}-{n}'+suffix
            if uid in refs: refs[uid]=None
            else:refs[uid]=[j,x,b]
    # Some scan layers read green letters as lower case, U or G.
    for year,ns in {1994:[115],1995:[22,37,119,142],1996:[42],2004:[76],2007:[104,131,179,180],2008:[111],
                    2009:[111],2010:[41],2011:[108],2013:[83,123],2014:[111,117,146],2015:[139],2016:[50],2019:[4,36]}.items():
        with pdf.PdfDocument(next(base.rglob(f'{year}*解析.pdf'))) as doc:
            for j in range(len(doc)):
                p=doc[j];tp=p.get_textpage();s=tp.get_text_range()
                for n in ns:
                    label={111:r'll l',108:'W8',50:r'5\.0'}.get(n,str(n))
                    m=re.search(r'(?<!\d)'+label+r' *[.．] *([aA如])',s)
                    if not m:continue
                    i=m.start(1)
                    x,b,r,h=tp.get_charbox(i)
                    scale=1340/p.get_width()
                    x0,_,_,top=p.get_bbox()
                    uid=f'306-{year}-{n}'+('-clinical' if year==2007 and n>150 else '')
                    refs[uid]=[j+1,round((x-x0)*scale),round((top-(b+h)/2)*scale)]
                tp.close()
                p.close()
    (OUT/'glyphs.json').write_text(json.dumps(refs))
if __name__=='__main__':read(Path(sys.argv[1]))
from functools import lru_cache
@lru_cache(maxsize=3)
def page(y,j):
    return Image.open(ROOT/f'public/papers/{y}/1/{j}.webp').convert('RGB')

def measure(im,count):
    arr=np.array(im,dtype=np.int16)
    r,g,b=arr.transpose(2,0,1)
    color=(g-r>75)&(g-b>40)
    ink=(np.max(arr,axis=-1)<144)|color
    density=ink[4:-4].sum(axis=0)
    # Find the gap after the printed number, then refine internal boundaries.
    starts=[x for x in range(39,62) if density[x]>=2 and (density[x-4:x]<2).all()]
    start=min(starts,key=lambda x:abs(x-52)) if starts else 52
    edges=[start-1]
    for i in range(1,count+1):
        center=round(start+15.28*i)
        edges.append(min(range(center-4,center+5),key=lambda x:density[x]+.45*abs(center-x)))
    fractions=[]
    for i,j in zip(edges,edges[1:]):
        n=ink[:,i:j].sum()
        fractions.append(round(float(color[:,i:j].sum()/max(n,1)),3) if n>30 else -1)
    result=''.join('ABCDE'[i] for i,v in enumerate(fractions) if v>.47)
    good=bool(starts and result and all(0<=v<.1 or v>.83 for v in fractions))
    return result,good,fractions

def scan(rows):
    refs=json.loads((OUT/'glyphs.json').read_text())
    result={}
    for uid in sorted(rows,key=lambda k:(k[4:8],refs.get(k) or [])):
        if not refs.get(uid):continue
        j,x,y=refs[uid]
        im=page(uid[4:8],j).crop((x-52,y-15,x+96,y+15))
        mark,ok,ratio=measure(im,5 if int(uid[4:8])<=2006 else 4)
        result[uid]=dict(mark=mark,ok=ok,ratio=ratio,page=j)
    (OUT/'ink.json').write_text(json.dumps(result))
    return result
