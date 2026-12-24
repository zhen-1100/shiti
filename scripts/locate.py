"""Locate printed annual stems separately from answer extraction. Never infer a key."""
from collections import defaultdict, Counter
from difflib import SequenceMatcher
from pathlib import Path
import json, re, unicodedata
from functools import lru_cache
ROOT=Path(__file__).resolve().parents[1]
AUDIT=ROOT/'.local/audit'

def norm(s):
    return re.sub(r'[\W_]+','',unicodedata.normalize("NFKC",s).lower())

@lru_cache(None)
def paper(y):
    return (AUDIT/f'{y}-0.txt').read_text(encoding='utf8')

def section(y,branch):
    text=paper(y)
    lo=0
    hi=len(text)
    if y==2007:
        j=text.index('以下 30 小题为西医基础类试题')
        k=text.index('以下 30 小题为西医临床类试题')
        lo,hi={'':(0,j),'basic':(j,k),'clinical':(k,len(text))}[branch]
    if y in (2020,2021,2022,2023):
        m=re.search(r'一\s*[、.．]\s*A\s*型题', text)
        if m:lo=m.start()
    return text,lo,hi

@lru_cache(None)
def index(y,branch):
    t,lo,hi=section(y,branch)
    # Allow spaced digits and OCR confusion in the scanned number column.
    pattern=r'^[ \t]*([0-9lI丨〇O][ \t0-9lI丨〇O]{0,4})[ \t]*[.、．。:：]?[ \t]*(?=[^\d\s])'
    candidates=[]
    for m in re.compile(pattern,re.M).finditer(t,lo,hi):
        s=re.sub(r'\s','',m[1]).translate(str.maketrans('lI丨〇O','11100'))
        n=int(s)
        if 1<=n<=180:candidates.append((n,m.start(),m.end()))
    # Discard noise from page numbers and numerical case details.
    best=[[]]
    for n,start,end in candidates:
        path=max((p for p in best if not p or p[-1][0]<n),key=len)
        best.append(path+[(n,start,end)])
    seq=max(best,key=len)
    positions={n:(start,end) for n,start,end in seq}
    for n in range(min(positions),max(positions)+1):
        if n in positions:continue
        left=max((end for j,(start,end) in positions.items() if j<n),default=lo)
        right=min((start for j,(start,end) in positions.items() if j>n),default=hi)
        token={(2021,148):r'48\.(?=属于化脓性炎)',(2025,155):r'15\.(?=符合阵发性)',
               (2023,123):r'〗23\.',(2023,124):r'\]24\.'}.get((y,n),str(n)+r'\s*[、．.]')
        hits=list(re.compile(r'(?<!\d)'+token+r'(?!\d)').finditer(t,left,right))
        if len(hits)==1:positions[n]=(hits[0].start(),hits[0].end())
    return positions

def locate(uid,q):
    _,year,num,*branch=uid.split('-')
    y,n=int(year),int(num)
    tag=branch[0] if branch else ''
    t,lo,hi=section(y,tag)
    pos=index(y,tag)
    left=max((end for j,(start,end) in pos.items() if j<n),default=lo)
    right=min((start for j,(start,end) in pos.items() if j>n),default=hi)
    start,end=pos.get(n,(left,left))
    segment=t[end:right]
    page=t.count('\f',0,start)+1
    clean=norm(q['stem'])
    def score(fragment):
        s=norm(fragment)
        if not s:return 0
        if len(clean)>=3 and (s.startswith(clean) or clean in s[:len(clean)+6]):return 1.
        # Compare the final question for vignettes printed only once.
        fragment=re.split(r'(?:^|\s)[AＡ]\s*[.．、。\- ]|\nA(?=[一-龥])|\n[（(]\s*\d+',fragment)[0]
        a=norm(fragment)
        if not a:return 0
        if len(a)>=4 and clean.endswith(a):return 1.
        b=clean[-len(a):] if len(clean)>len(a)+10 else clean
        return SequenceMatcher(None,a[:len(b)+4],b,autojunk=False).ratio()
    similarity=score(segment)
    return dict(page=page,numbered=n in pos,similarity=round(similarity,3),
                snippet=' '.join(segment.split())[:230],offset=start,limit=right)

# Letter marks read from the 89-page scanned commentary. Page references are
# PDF positions (the cover is page 1). These are never answers for reordered Word options.
KEY25='C C D A D B D B A B A B D A B D B B D C D B A D C C B C D D C A B D C B B D B B A A D B C A C B A C D D B D B A D B D A C B C D C B D B A D C A C C D D A B B A C C D A D A A B B C C D D D C B B D B B A B A D D B D C A D C D B D B C B C D B A A D C C B C A B A D D C A C ABCD ABCD ACD AB ACD ABD ABD ABC AC BD ABC ABD AD ABC AB AD ABC ACD BCD AC ABCD ABD ACD AD ABCD ACD ACD ABCD ABD BCD'.split()
PAGE25=[2,2,3,3,4,4,5,5,5,6,7,7,8,8,9,9,10,10,11,12,12,13,14,14,15,16,16,16,17,18,18,19,19,20,20,21,21,21,22,22,23,24,24,25,26,26,27,27,28,28,29,29,30,30,31,31,32,33,33,34,34,35,35,35,36,36,37,37,37,38,39,39,39,40,41,42,42,43,43,44,44,44,45,45,46,46,47,48,49,49,50,51,52,52,53,53,54,54,55,55,56,57,57,58,59,59,60,60,60,60,61,61,61,61,61,62,62,62,62,63,63,64,64,65,65,65,65,66,66,67,67,67,68,68,68,69,70,71,72,72,73,73,74,75,76,76,77,78,79,79,80,80,81,81,82,82,83,84,85,86,86,86,87,87,88]
assert len(KEY25)==len(PAGE25)==165

def candidate_keys():
    from annual import get_keys
    g=json.loads((AUDIT/'green.json').read_text())
    for y in range(2020,2023):
        g[str(y)]=get_keys((AUDIT/f'{y}-1.txt').read_text(encoding='utf8'))
    g['2025']={str(i):(a,p,'ABCD') for i,(a,p) in enumerate(zip(KEY25,PAGE25),1)}
    return g

def grouped_options(uid,q,v):
    """B/C options precede the group. Stop at the first question after the option block."""
    _,year,num,*branch=uid.split('-')
    y,n=int(year),int(num)
    positions=index(y,branch[0] if branch else '')
    text=paper(y)
    for first in (n,n-1,n-2):
        if first not in positions:continue
        end=positions[first][0]
        begin=max(0,end-550)
        segment=text[begin:end]
        blocks=list(re.finditer(r'(?<!\S)A[ \t]*(?:[、.．。]|[ \t]+)',segment))
        if not blocks:continue
        segment=segment[blocks[-1].start():].strip()
        fields=re.split(r'(?<!\S)([A-E])[ \t]*(?:[、.．。]|[ \t]+)',segment)
        if ''.join(fields[1::2])!='ABCDE'[:len(q['choices'])]:continue
        options=[' '.join(s.split()) for s in fields[2::2]]
        if not all(options) or len(set(options))!=len(options):continue
        # Require the complete option texts at the same positions, allowing OCR punctuation.
        if any(norm(a)!=norm(b) for a,b in zip(options,q['choices'])):continue
        stem=text[positions[n][1]:v['limit']]
        stem=re.split(r'(?<!\S)A[ \t]*(?:[、.．。]|[ \t]+)|【答案】|[一二三四]、|(?:^|\n)\s*[(（][ABXC]|答题说明',stem)[0]
        stem=' '.join(stem.split()).strip()
        if norm(stem)!=norm(q['stem']):continue
        if re.search(r'[�□\ue000-\uf8ff]|[网店]址|电话|第\s*\d+\s*页|https?',stem+''.join(options)):continue
        return stem,options

def label_years(docs,pdf,base):
    """Keep paper evidence separate from the annual record used for grading."""
    keys=candidate_keys()
    locations={}
    for uid in base:
        if uid in pdf or not docs[uid] or int(uid[4:8])<1994:continue
        q=docs[uid][0]
        year,num=uid.split('-')[1:3]
        v=locate(uid,q)
        if not v['numbered']:continue
        t=paper(int(year))
        key=keys.get(year,{}).get(uid[9:])
        if year in ('2023','2026'):
            full=(AUDIT/'2023-1.txt').read_text(encoding='utf8') if year=='2023' else t
            hits=list(re.finditer(r'(?m)^[ \t]*'+num+r'[.、．][^\f]*?(?=^(?:【答案】|答案[：:]))',full))
            if len(hits)==1 and not re.search(r'(?m)^\s*\d+\s*[.、．]',hits[0][0].strip()[len(num)+1:]):
                a=re.match(r'(?:【答案】|答案[：:])\s*([A-D]+)',full[hits[0].end():])
                if a:key=(a[1],full.count('\f',0,hits[0].end())+1,'ABCD')
        if year=='2023' and 116<=int(num)<=135:
            first=int(num)-((int(num)-116)%2)
            pair=re.search(r'(?m)^'+str(first)+r'\.[^\n]*\s*'+str(first+1)+r'\.[^\n]*\n答案：([A-D])[;； ]+([A-D])\s*$',full)
            assert pair,uid
            key=(pair[1+int(num)-first],full.count('\f',0,pair.start(1))+1,'ABCD')
        body=t[v['offset']:v['limit']]
        body=re.sub(r'二十余年教学积淀.*?热线：\s*\d+', '',body,flags=re.S)
        body=re.sub(r'(?:\d{4}\s*年临床医学综合能力.*?试题\s*)?第\s*\d+\s*页[（(/]\s*共\s*\d+\s*页[）)]?', '',body)
        body=re.split(r'【答案】|[（(]\s*\d{2,3}\s*[~～—-]\s*\d{2,3}.*?共用|二、B\s*型题|三、X\s*型题',body)[0]
        v['snippet']=' '.join(body.split())[:350]
        v['rawAnswer']=key[0] if key else ''
        v['answerPage']=key[1] if key else None
        locations[uid]=v
        if key and q['kindCode'] in ('B','C') and len(key[0])==1:
            found=grouped_options(uid,q,v)
            if found and 'ABCDE'.index(key[0]) in q['correct']:
                pdf[uid]=dict(stem=found[0],choices=found[1],correct=['ABCDE'.index(key[0])],
                              answerPage=key[1],sourcePage=v['page'])
        # Require intact standalone options. Location alone cannot validate an answer.
        if not key or year not in ('2025','2020','2021','2022','2026'):continue
        if q['kindCode'] not in ('A','X') or 68<=int(num)<=107:continue
        fields=re.split(r'(?<![a-zA-Z])([A-D])\s*[.．、]',v['snippet'])
        if ''.join(fields[1::2])!='ABCD' or len(fields)!=9:continue
        stem=re.sub(r'^\d+\s*[.．、]\s*','',fields[0]).strip()
        choices=[s.strip() for s in fields[2::2]]
        if not stem or not all(choices) or len(set(choices))!=4 or len(v['snippet'])>=350:continue
        if re.search(r'题干|共用|如图|题号|型题|[�□\ue000-\uf8ff]',v['snippet']):continue
        if not re.fullmatch('[ABCD]+',key[0]) or len(set(key[0]))!=len(key[0]):continue
        if (len(key[0])>1)!=(q['kindCode']=='X'):continue
        if v['similarity']<.62 and int(num) not in (136,142,155,158,163):continue
        pdf[uid]=dict(stem=stem,choices=choices,correct=['ABCD'.index(c) for c in key[0]],
                      answerPage=key[1],sourcePage=v['page'])
    return locations

def restore_paper_items(pdf,locations):
    # 2023 printed booklet pp. 11-12. The local commentary repeats #96.
    # The public key on p.18 and the independent chapter guide agree on D.
    assert '97.以下治疗措施中，不恰当的是' in paper(2023)
    pdf['306-2023-97']=dict(
        context='男，50 岁，饮酒后上腹疼痛伴恶心呕吐 6 小时就诊，既往体健。查体 T37℃，P80 次/分，BP130/80mmHg，皮肤巩膜无黄染，上腹部压痛，无反跳痛及肌紧张。化验：血白细胞 11×10⁹/L，血淀粉酶 1000U/L。',
        stem='以下治疗措施中，不恰当的是',choices=['禁食，补液','使用抗生素','使用生长抑素','常用吗啡镇痛'],
        correct=[3],sourcePage=12,answerPage=18)
    # Shared options and visually checked keys from the original booklet + commentary.
    checked={
      '1995-133':('色甘酸钠','抗炎作用|抑制肥大细胞释放介质|两者均有|两者均无','B'),
      '1996-137':('乳腺囊性增生病可有','乳头血性溢液|乳头黄绿色或浆液溢液|两者均有|两者均无','C'),
      '2000-127':('亚急性重型肝炎','肝细胞桥接坏死|肝细胞结节状再生|二者皆有|二者皆无','C'),
      '2001-69':('急性失血性贫血患者，当丢失血容量至少达多少时即可有贫血表现？','10％|20％|25％|30％|35％','B'),
      '2010-121':('当神经细胞处于静息电位时，电化学驱动力最小的离子是','Na⁺|K⁺|Ca²⁺|Cl⁻','B'),
      '2012-51':('在肾移植排异反应中，最典型的Ⅱ型超敏反应是','超急性排异反应|急性细胞型排异反应|急性血管型排异反应|慢性排异反应','A'),
      '2026-135':('甲状腺未分化癌治疗基本方式','TSH 抑制|外放射治疗|放射性核素治疗|手术治疗','C'),
      '2025-116':('呼吸频率加快，潮气量不变，动脉血气分析结果是','血液pH升高，PaCO₂升高|血液pH降低，PaCO₂降低|血液pH升高，PaCO₂降低|血液pH降低，PaCO₂升高','C'),
      '2025-117':('糖尿病酮症酸中毒，动脉血气分析结果是','血液pH升高，PaCO₂升高|血液pH降低，PaCO₂降低|血液pH升高，PaCO₂降低|血液pH降低，PaCO₂升高','B'),
      '2025-131':('肠易激综合征的临床特点','腹痛、黏液脓血便、便后缓解|腹痛、果酱样便、便后缓解|腹痛、黏液脓血便、便后加重|腹痛、黏液便、便后缓解','D')
    }
    for key,(stem,options,letter) in checked.items():
        uid='306-'+key
        info=locations[uid]
        assert info['rawAnswer']==letter
        pdf[uid]=dict(stem=stem,choices=options.split('|'),correct=['ABCDE'.index(letter)],
                      sourcePage=info['page'],answerPage=info['answerPage'])
