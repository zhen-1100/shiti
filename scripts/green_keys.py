"""Recover green answer letters only where PDF glyphs align with the rendered ink."""
import re
import sys
import json
from pathlib import Path
import pypdfium2 as pdf
import numpy as np

CACHE=Path(__file__).resolve().parents[1]/'.local'/'source-check'
CACHE.mkdir(exist_ok=True,parents=True)

def read_key(page):
    tp=page.get_textpage()
    text=tp.get_text_range()
    scale=3
    bitmap=page.render(scale=scale)
    pixels=np.asarray(bitmap.to_pil().convert('RGB'))
    x0,_,_,top=page.get_bbox()
    for m in re.finditer(r'^\s*(\d{1,3})\s*[.．、]\s*(A *B *C *D(?: *E)?)',text,re.M):
        answer=''
        letters=m[2].replace(' ','')
        centers=[]
        for a in re.finditer('[A-E]',m[2]):
            i=m.start(2)+a.start()
            if i>=tp.count_chars() or tp.get_text_range(i,1)!=a[0]:
                break
            x,b,r,h=tp.get_charbox(i)
            if not (3<r-x<11 and 4<h-b<13 and -2<x-x0<165):
                break
            centers.append((x+r)/2)
            # Reject letters with insufficient ink, marginal green, or ambiguous registration.
            crop=pixels[round((top-h)*scale):round((top-b)*scale),
                        round((x-x0+0.35)*scale):round((r-x0-0.35)*scale)].astype('int16')
            if crop.size==0:break
            red,green,blue=crop.transpose(2,0,1)
            vivid=((green-red>90)&(green-blue>55)).mean()
            dark=((green<115)&(red<115)&(blue<115)).mean()
            if vivid>0.105 and dark<0.045:
                answer+=a[0]
            elif not (vivid<0.013 and dark>0.095):
                break
        else:
            if answer and all(4.8<b-a<11.5 for a,b in zip(centers,centers[1:])):
                yield int(m[1]),letters,answer
    tp.close()
    bitmap.close()

def build(root):
    combined={}
    for year in range(1994,2020):
        path=next(root.rglob(str(year)+'*解析.pdf'))
        found={}
        with pdf.PdfDocument(path) as doc:
            for i in range(len(doc)):
                page=doc[i]
                for n,letters,answer in read_key(page):
                    if n in found:found[n]=None
                    else:found[n]=[answer,i+1,letters]
                page.close()
        combined[year]={k:v for k,v in found.items() if v}
        print(year,len(combined[year]),list(combined[year].items())[:2],flush=True)
        (CACHE/'green.json').write_text(json.dumps(combined),encoding='utf8')

if __name__=='__main__':
    build(Path(sys.argv[1]))
