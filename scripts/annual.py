"""Build yearly practice sets from the local PDF collection; unresolved items require review."""
from collections import Counter
import gzip
import json
from pathlib import Path
import re
import sys

from compare_2024 import extract, build as compare
from green_keys import CACHE, build as green
from render_papers import ROOT, sources

NUMBER = re.compile(r'^[ \t]*(\d{1,3})[ \t]*[.．、](?!\d)', re.M)
OPTION = re.compile(r'(?<![A-Za-z])([A-E])[ \t]*[.．、]')
LOOSE_OPTION = re.compile(r'(?<!\S)([A-E])(?:[ \t]*[.．、]|[ \t]+)')
FOOTER = re.compile(r'^(?:\d{4}年临床医学综合能力.*?试题\s*)?第\s*\d+\s*页[（(/]\s*共\s*\d+\s*页[）)]?\s*$',re.M)
SKIP = re.compile(r'图示|下图|见图|如图|图中|图所示|题干|共用|[小各]题|备选答案|答题说明|答案[：:]|第\s*\d+\s*页|[�□\ue000-\uf8ff]|缺失|题目不详|该患者|该病人|上述患者|此时最')

def pages(source):
    return '\f'.join(FOOTER.sub('',p) for p in extract(source).split('\f'))

def get_keys(text):
    found = {}
    for m in re.finditer(r'^(\d+)[.．]\s*【标准答案】\s*([A-D]+)[ \t]*$',text,re.M):
        n=m[1]
        found[n] = None if n in found else (m[2],text.count('\f',0,m.start())+1,'ABCD')
    return found

def independent(year,n):
    if year <= 2004:
        return n <= 92 or n >= (139 if year <= 2002 else 129)
    if year <= 2007:
        return n <= 106 or (year != 2007 and n >= 129)
    if year <= 2016:
        return n < 90 or n >= 151
    return n < 67 or 108 <= n <= 115 or n >= 136

def parse(year,text,keys):
    inline = year in (2023,2026)
    edition=int(year==2023)
    answer_edition=int(year!=2026)
    matches=list(NUMBER.finditer(text))
    counts=Counter(int(m[1]) for m in matches)
    for i,m in enumerate(matches):
        n=int(m[1])
        if not independent(year,n) or counts[n]!=1 or not 1<=n<=180:
            continue
        following=matches[i+1] if i+1<len(matches) else None
        if not inline and (not following or int(following[1])!=n+1):
            continue
        block=text[m.end():following.start() if following else None]
        p=text.count('\f',0,m.start())+1
        if inline:
            a=re.search(r'^(?:【答案】|答案[：:])[ \t]*([A-D]+)[ \t]*$',block,re.M)
            if not a:
                continue
            key=a[1]
            block=block[:a.start()]
            ap=p+block.count('\f')
            letters='ABCD'
        elif keys.get(str(n)):
            key,ap,letters=keys[str(n)]
        else:
            continue
        if SKIP.search(block):
            continue
        parts=OPTION.split(block)
        if ''.join(parts[1::2])!=letters and year in (2006,2010,2015):
            parts=LOOSE_OPTION.split(block)
        if ''.join(parts[1::2])!=letters or len(letters)<4:
            continue
        fields=[' '.join(x.split()) for x in parts[::2]]
        fields[0]=re.sub(r'\s*淘宝店铺：https?://.*$','',fields[0])
        if not all(fields) or len(fields[0])<5 or len(set(fields[1:]))!=len(letters) or max(map(len,fields[1:]))>130:
            continue
        if len(key)!=len(set(key)) or not set(key)<=set(letters) or (n>=129)!=(len(key)>1):
            continue
        label='试题与答案' if year==2026 else '解析'
        yield dict(id=f'306-{year}-{n}',year=year,number=n,sourcePage=p,sourceEdition=edition,
                   answerPage=ap,answerEdition=answer_edition,stem=fields[0],choices=fields[1:],
                   correct=[ord(c)-65 for c in key],hint='请结合题干逐项判断。',
                   reason=f'参考答案取自 {year} 年{label}第 {ap} 页，第 {n} 题。自动提取，尚未逐题复核。')

def build(base):
    compare(base)
    if '--reuse-keys' not in sys.argv:
        green(base)
    marks=json.loads((CACHE/'green.json').read_text(encoding='utf8'))
    banks=[]
    for year,items in sources(base):
        if year in (2019,2024,2025):
            continue
        text=pages(items[int(year==2023)][1])
        if 2020<=year<=2023:
            # Drop the cover instructions, whose numbers restart at one.
            start=re.search(r'一、\s*A\s*型题',text)
            if start:
                text='\f'*text.count('\f',0,start.start())+text[start.start():]
        keys=get_keys(pages(items[1][1])) if 2020<=year<=2022 else marks.get(str(year),{})
        questions=list(parse(year,text,keys))
        print(year,len(questions),flush=True)
        if questions:
            banks.append(dict(id=f'exam-{year}',name=f'{year} 年真题',topic='306 西医综合',questions=questions))
    payload = json.dumps(banks, ensure_ascii=False, separators=(',', ':')).encode('utf8')
    (ROOT/'src/local/1994-2026.json.gz').write_bytes(gzip.compress(payload, compresslevel=9, mtime=0))

if __name__=='__main__':
    build(Path(sys.argv[1]))
