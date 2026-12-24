"""Compare the two 2024 transcriptions supplied locally. Keep source PDFs and output local."""
from pathlib import Path
import json
import re
import sys

import pypdfium2 as pdf

def extract(path):
    with pdf.PdfDocument(path) as doc:
        pages = []
        for i in range(len(doc)):
            page = doc[i]
            text = page.get_textpage()
            pages.append(text.get_text_range().replace('\r',''))
            text.close()
            page.close()
        return '\n\f\n'.join(pages)


def parse(text, labeled):
    pattern = r'^2024N(\d+)[ABX]\.' if labeled else r'^(\d{1,3})\.'
    starts = list(re.finditer(pattern, text, re.M))
    result = {}
    for i, match in enumerate(starts):
        n = int(match[1])
        block = text[match.end():starts[i+1].start() if i+1<len(starts) else None]
        answer = re.search(r'答案[：:]\s*([A-D]+)(?=\s|$)',block)
        if not answer:
            continue
        parts = re.split(r'^\s*([A-D])\.',block[:answer.start()],flags=re.M)
        if parts[1::2]!=list('ABCD'):
            continue
        fields = [' '.join(s.split()) for s in parts[::2]]
        key=answer[1]
        if not all(fields) or len(set(fields[1:]))!=4 or len(set(key))!=len(key) or (n<=135 and len(key)!=1):
            continue
        if n in result:
            result[n]=None
            continue
        result[n]=(fields,key,text.count('\f',0,match.start())+1)
    return result


def normalized(fields):
    return [re.sub(r'\s','',s) for s in fields]


def build(base):
    sources=[next(base.rglob(prefix+'*2024*pdf')) for prefix in ('【徐琦】','【海文】')]
    a,b=[parse(extract(f),i==0) for i,f in enumerate(sources)]
    third=extract(next(base.rglob('【文都】*2024*pdf')))
    marker=list(re.finditer(r'^(\d{1,3})\.(?!\d)',third,re.M))
    keys={}
    for i,m in enumerate(marker):
        n=int(m[1])
        answers=re.findall(r'正确答案[：:]\s*([A-D,]+)',third[m.end():marker[i+1].start() if i+1<len(marker) else None])
        if len(answers)==1:
            pair=answers[0].split(',')
            if 116<=n<=135 and n%2==1 and len(pair)==2:
                keys[n-1],keys[n]=pair
            elif len(pair)==1:
                keys[n]=pair[0]
    included=[]
    questions=[]
    for n in range(1,166):
        if not a.get(n) or not b.get(n):
            continue
        fields,key,page=a[n]
        other,second,p=b[n]
        if normalized(fields)!=normalized(other) or key!=second or keys.get(n)!=key:
            continue
        if any(word in ''.join(fields) for word in ['如图','下图','见图','共用题干','�','缺失','题干不详','回忆不全']):
            continue
        assert n not in included
        included.append(n)
        questions.append(dict(id=f'306-2024-{n}',stem=fields[0],choices=fields[1:],
            correct=[ord(c)-65 for c in key],year=2024,number=n,sourcePage=page,answerPage=page,
            hint='请结合题干逐项判断。',reason=f'参考答案来源：徐琦版第 {page} 页、海文版第 {p} 页。两份资料题干、选项一致，参考答案另与文都版题号比对一致，未作医学复核。'))
    print('2024 matched',len(included))
    if not questions:
        raise ValueError('未匹配到题目')
    groups=[dict(id='exam-2024',name='2024 年真题',topic='306 西医综合',questions=questions)]
    target=Path(__file__).resolve().parents[1]/'src'/'local'/'2024.json'
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(groups,ensure_ascii=False,indent=2),encoding='utf8')


if __name__=='__main__':
    build(Path(sys.argv[1]))
