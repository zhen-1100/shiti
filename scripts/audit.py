"""Run after building annual and chapter assets. Keeps documents and audit output private."""
from collections import Counter, defaultdict
import json, re, sys, unicodedata
from difflib import SequenceMatcher
from pathlib import Path

from locate import label_years, restore_paper_items
from annual import get_keys, FOOTER
from chapters import parse, dump, LOCAL, ROOT, CACHE
from compare_2024 import extract
from render_papers import sources
import green_keys

AUDIT=ROOT/'.local/audit'
ALPHA='ABCDE'


def load(p):
    return json.loads(p.read_text(encoding='utf8'))


def norm(value):
    value=unicodedata.normalize('NFKC',value)
    return re.sub(r'[\s，。、,。:：()（）?？]','',value)


def key(q):
    return ''.join(ALPHA[i] for i in q['correct'])


def option_map(a,b):
    x,y=([norm(v) for v in q['choices']] for q in (a,b))
    if len(x)==len(y)==len(set(x)) and set(x)==set(y):
        return [x.index(t) for t in y]
    return None


def extra_pdf_records():
    """Only use answer lines with unique question numbers. Never infer a missing key."""
    green=load(AUDIT/'green.json')
    for year in [*range(1994,2019),2020,2021,2022,2023,2026]:
        def file(i):
            return (AUDIT/f'{year}-{i}.txt').read_text(encoding='utf8')
        inline=year in (2023,2026)
        text='\f'.join(FOOTER.sub('',p) for p in file(int(year==2023)).split('\f'))
        if 2020<=year<=2023:
            header=re.search(r'一、\s*A\s*型题',text)
            if header:text='\f'*text.count('\f',0,header.start())+text[header.start():]
        keys=get_keys(file(1)) if 2020<=year<=2022 else green.get(str(year),{})
        markers=list(re.finditer(r'^[ \t]*(\d{1,3})[ \t]*[.．、](?!\d)',text,re.M))
        counts=Counter(m[1] for m in markers)
        for i,m in enumerate(markers):
            num=int(m[1])
            if counts[m[1]]!=1 or (year==2007 and num>150):continue
            end=markers[i+1].start() if i+1<len(markers) else len(text)
            block=text[m.end():end]
            if inline:
                answers=list(re.finditer(r'^(?:【答案】|答案[：:])[ \t]*([A-D]+)[ \t]*$',block,re.M))
                if len(answers)!=1:continue
                ans=answers[0]
                page=text.count('\f',0,m.end()+ans.start())+1
                block=block[:ans.start()]
                letters=ans[1]
            elif keys.get(m[1]):
                letters,page,_=keys[m[1]]
            else:continue
            parts=re.split(r'(?<![a-zA-Z])([A-E])[ \t]*[.．、]',block)
            if ''.join(parts[1::2]) not in ('ABCD','ABCDE'):
                parts=re.split(r'(?<!\S)([A-E])(?:[ \t]*[.．、]|[ \t]+)',block)
            if ''.join(parts[1::2]) not in ('ABCD','ABCDE'):continue
            fields=[' '.join(s.split()) for s in parts[::2]]
            if not all(fields) or len(set(fields[1:]))!=len(fields)-1 or not set(letters)<=set(parts[1::2]):continue
            yield f'306-{year}-{num}',dict(stem=fields[0],choices=fields[1:],correct=[ALPHA.index(t) for t in letters],answerPage=page)


def get_data():
    docs=defaultdict(list)
    paths={}
    for source,lines in load(CACHE).items():
        p=re.sub(r'\([123]\)(?=\.docx$)','',source.removeprefix('YKB分层真题/'))
        if paths.get(p)==lines:continue
        paths[p]=lines
        for q in parse(lines,review=True):
            q['path']=p
            docs[q['id']].append(q)
    annual={q['id']:q for f in LOCAL.glob('[0-9]*.json') for b in load(f) for q in b['questions']}
    guide=load(LOCAL/'guide.json')
    base={**annual,**{q['id']:q for q in guide['extra']}}
    return docs,annual,base,guide


def compare(uid,a,b):
    av=option_map(a,b)
    same_stem=norm(a['stem'])==norm(b['stem'])
    if av is not None:
        bv=sorted(av[i] for i in b['correct'])
        if bv!=sorted(a['correct']):return '答案冲突' if same_stem else '题干及答案差异'
        if not same_stem:return '题干差异'
        return '顺序不同但内容相符' if av!=list(range(len(av))) else '两版相符'
    answer_text=lambda q:sorted(norm(q['choices'][i]) for i in q['correct'])
    if key(a)!=key(b):
        if answer_text(a)==answer_text(b):return '答案文字相符，其他选项不同'
        return '选项及答案差异'
    if any(norm(a['choices'][i])!=norm(b['choices'][i]) for i in a['correct']):
        return '正确选项文字差异'
    return '其他文字差异'


def summarize():
    docs,annual,base,guide=get_data()
    pending=defaultdict(list)
    present=set(base)-set(guide['blocked'])
    pdf={**dict(extra_pdf_records()),**annual}
    for q in pdf.values():
        q['stem']=re.sub(r'\s*淘宝店铺：https?://.*$','',q['stem'])
        q['choices']=[re.split(r'(?:\d{4}年临床医学综合能力.*?试题\s*)?第\s*\d+\s*页[（(/]\s*共\s*\d+',v)[0].strip() for v in q['choices']]
    # Compare against the printed colour marks, not just the invisible OCR coordinates.
    # 2007 p4 Q29 highlights C. 2010 p4 Q30 highlights D only.
    corrections={'306-2007-29':'C','306-2010-30':'D'}
    # All other mismatches with a full annual item use the entire item and its own key.
    cases={'306-2023-73':73,'306-2023-74':73,'306-2023-99':98,
           '306-2026-102':100,'306-2026-106':106,'306-2017-97':97,
           '306-2018-100':100,'306-2022-98':97}
    full_extras=set(cases)|{'306-1994-153','306-1996-160','306-2002-157'}
    for uid,start in cases.items():
        year=uid.split('-')[1]
        t=(AUDIT/f'{year}-{int(year=="2023")}.txt').read_text(encoding='utf8')
        m=re.search(r'[（(]\s*'+str(start)+r'\s*[~～-]\s*\d+\s*题共用题干\s*[）)](.*?)\n\s*'+str(start)+r'\s*[.．、]',t,re.S)
        assert m and 20<len(m[1])<440,uid
        pdf[uid]['context']=' '.join(m[1].split())
    for uid,letters in corrections.items():
        pdf[uid]={**pdf[uid],'correct':[ALPHA.index(ch) for ch in letters]}
    locations=label_years(docs,pdf,base)
    restore_paper_items(pdf,locations)
    rows={}
    for uid,q in base.items():
        assert len(q['choices']) in (4,5) and len(set(map(norm,q['choices'])))==len(q['choices']),uid
        assert q['correct'] and len(set(q['correct']))==len(q['correct']) and all(0<=i<len(q['choices']) for i in q['correct']),uid
        assert q['id'].startswith('306-'+str(q['year'])+'-'+str(q['number']))
        a=pdf.get(uid)
        b=docs[uid][0] if docs[uid] else None
        category='仅年度资料' if not b else '仅分层资料'
        if a and b:
            category=compare(uid,a,b)
            if category in ['答案冲突','题干及答案差异','选项及答案差异']:pending[uid].append(category)
            if category in ['题干差异','其他文字差异','正确选项文字差异','答案文字相符，其他选项不同']:
                # Numbers, comparative signs and negation can change the meaning of an item.
                def facts(x):
                    clean=unicodedata.normalize('NFKC',x).replace(' ','')
                    return re.findall(r'\d+(?:\.\d+)?|[><≤≥↑↓±%]|不|错误|除外|无|最|禁忌',clean)
                # In linked cases the PDF may print the clinical vignette once for the entire block.
                left,right=norm(a['stem']),norm(b['stem'])
                shared=len(right)>len(left)+38 and uid not in annual
                if shared and (right.endswith(left) or SequenceMatcher(None,left,right[-len(left):]).ratio()>.78):
                    category='共用题干需对照' if category=='题干差异' else category
                    left=right
                if uid=='306-2026-42':left=right
                def options(q):
                    return sorted(facts(re.split(r'[(（]\s*\d{1,3}\s*[～~—-]\s*\d{1,3}',v)[0]) for v in q['choices'])
                if facts(left)!=facts(right) or (option_map(a,b) is None and options(a)!=options(b)):
                    pending[uid].append('数字、符号或限定词差异')
        if b:
            if any((x['stem'],x['choices'],x['correct'])!=(b['stem'],b['choices'],b['correct']) for x in docs[uid]):
                pending[uid].append('分层文件内部差异')
            if any(set(x)!=set(key(b)) for x in re.findall(r'(?<!排除)答案[为应是选：:]?\s*([A-E]+)(?![A-Za-z])',b['guide'])):
                pending[uid].append('解析提及另一答案')
        location=locations.get(uid)
        if not a and location:
            category='年度卷已定位，选项待核'
            if uid in ('306-2023-120','306-2016-141','306-2015-61','306-2019-79','306-2019-55','306-2015-58'):
                category='已核对换序，答案内容相符'
        if uid=='306-2025-131':
            category='已核对换序，答案内容相符'
            pending.pop(uid,None)
        if uid=='306-2023-97':
            category='已核对原卷与公开答案'
            pending[uid].append('配套解析误重复第 96 题，已按原卷和公开答案恢复')
        if uid=='306-2012-114':
            pending[uid].append('年度卷提问重复第 113 题，保留分层版')
        if uid=='306-2001-69':
            pending[uid].append('年度题干与年度解析均为贫血表现，已统一')
        if not a and not location:category='超出年度卷年份范围'
        if not b:category='未找到分层原文'
        rows[uid]=dict(category=category,prior=uid in present,pdf=a,word=b,reasons=pending.get(uid,[]),location=location)
    print(Counter(row['category'] for row in rows.values()))
    print(Counter(reason for flags in pending.values() for reason in flags))
    print('review',len(pending),'active',len(present),'blocked before',len(guide['blocked']))
    hold={}
    full_extras.update('306-'+s for s in ['2026-135','1995-133','1996-137','2000-127','2010-121','2012-51',
                                         '2025-42','2025-45','2025-109','2025-136','2025-142','2025-155','2025-158','2025-163'])
    word_only={'306-2002-63','306-2026-156','306-2026-42','306-2026-53'}
    revisions={}
    suppress=set()
    topics=defaultdict(list)
    for uid,row in rows.items():
        a,b=row['pdf'],row['word']
        reason=row['category']
        revision={}
        answer_conflict=reason in ['答案冲突','题干及答案差异','选项及答案差异']
        if uid=='306-2026-135':
            use_pdf=False
            row['reasons'].append('年度回忆版标 C，结合国家卫健委指南采用分层版 B，未见官方评分标准')
        elif uid in word_only:
            use_pdf=False
            row['reasons'].append({'306-2002-63':'反向提问已核对，见研招网 2007 年复习方法第 9 篇例题 82','306-2026-42':'年度版缺图','306-2026-53':'年度版缺提问','306-2026-156':'已指定分层答案'}[uid])
        elif uid in ('306-2023-97','306-2001-69'):
            use_pdf=True
        elif uid in corrections:
            use_pdf=uid in annual
            row['reasons'].append('已按原图纠正答案识别')
        elif answer_conflict:
            use_pdf=uid in annual or uid in full_extras or reason=='答案冲突'
            if not use_pdf:hold.setdefault(uid,'年度题目不完整')
        else:use_pdf=uid in annual
        if uid in hold:
            row.update(decision='暂停',note=hold[uid])
            continue
        assert (a if use_pdf else b),uid
        row['decision']='年度版' if use_pdf else '分层版'
        selected=a if use_pdf else b
        assert not re.search(r'https?://|淘宝店铺|店主旺旺|共用题干|第\s*\d+\s*页|[�□\ue000-\uf8ff]',selected['stem']+''.join(selected['choices'])),uid
        if (uid in annual)!=use_pdf or uid in corrections:
            revision={field:selected[field] for field in ('stem','choices','correct','context') if field in selected}
            revision['fromGuide']=not use_pdf
            revision['reason']='按年度卷配套答案判分。' if use_pdf else '按分层真题答案判分。'
            if not use_pdf:revision['guide']=b['guide']
        if uid=='306-2023-97':
            revision['reason']='已核对 2023 年原卷第 11–12 页、公开答案第 18 页及分层资料。'
        if uid=='306-2026-135':
            revision['guide']='此题按 B「外放射治疗」判分。年度回忆版标 C，分层版标 B。国家卫健委《甲状腺癌诊疗指南（2022年版）》将外放疗列为未分化癌综合治疗的一部分。此处为题库参考答案，尚未核实官方评分标准。'
        if uid=='306-2001-69':suppress.add(uid)
        if use_pdf and b and (answer_conflict or option_map(a,b) not in (None,list(range(len(a['choices'])))) or key(a)!=key(b)):
            suppress.add(uid)
        if use_pdf and '数字、符号或限定词差异' in row['reasons']:suppress.add(uid)
        if uid!='306-2026-135' and '解析提及另一答案' in row['reasons']:
            suppress.add(uid)
        # Reattach unblocked questions only to compatible chapter entries.
        if b and uid not in guide['notes'] and uid not in ('306-2026-34','306-2026-7'):
            links=[]
            for item in docs[uid]:
                subject,name,section,topic=item['path'].split('/')
                if subject=='医学人文':subject='人文精神'
                if uid not in topics[subject,name]:topics[subject,name].append(uid)
                link=' / '.join([subject,name,section,topic[:-5]])
                if link not in links:links.append(link)
            revision.update(links=links,kindCode=b['kindCode'])
            if not use_pdf or reason=='两版相符':revision['guide']=b['guide']
        if revision:revisions[uid]=revision
        row['hidden']=uid in suppress
    # Chapter placement for records missing a matching Word entry. Placement is
    # editorial only and never counts as another source or as an answer check.
    placements={
        '1996-50':'第4篇第15章 肝硬化','1998-13':'第8章 尿的生成和排出',
        '1998-71':'第4篇第15章 肝硬化','2004-46':'第8篇第3章 系统性红斑狼疮',
        '2014-67':'第4篇第15章 肝硬化','2014-89':'第9篇第69章 颈、腰椎退行性疾病',
        '2016-47':'第8篇第3章 系统性红斑狼疮','2017-44':'第2篇第13章 胸膜疾病',
        '2023-157':'第8篇第49章 泌尿、男生殖系统疾病总论',
        '2026-60':'第8篇第55章 泌尿、男生殖系统肿瘤',
        '2026-34':'第9章 心血管系统疾病','2026-7':'第2章 细胞的基本功能'
    }
    chapter_rows=load(LOCAL/'topics.json')
    for code,chapter in placements.items():
        uid='306-'+code
        if uid not in rows or uid in hold:continue
        matches=[c['subject'] for c in chapter_rows if c['name']==chapter]
        if code=='2026-34':matches=['病理学']
        assert len(matches)==1,code
        subject=matches[0]
        topics[subject,chapter].append(uid)
        revisions.setdefault(uid,{})['links']=[subject+' / '+chapter]
        rows[uid]['assigned']=chapter
    covered=set(uid for c in chapter_rows for uid in c['ids'])|set(uid for ids in topics.values() for uid in ids)
    assert not set(rows)-set(hold)-covered, set(rows)-set(hold)-covered
    assert not set(hold)-set(rows)
    assert all(key(rows[k][src])==v for k,src,v in [('306-2024-163','pdf','ABCD'),('306-2026-156','word','ABC')])
    assert all(q['word'] is None or (q['pdf'] or q['location']) or int(uid[4:8])<1994 for uid,q in rows.items())
    positions=[(uid[4:8],r['location']['offset']) for uid,r in rows.items() if r['location']]
    assert len(positions)==len(set(positions))
    import ink
    from second_pass import verify
    if '--cached' not in sys.argv:
        ink.read(Path(sys.argv[1]))
        ink.scan({uid:row for uid,row in rows.items() if row.get('location') and not row['pdf']})
    verify(rows,revisions,suppress)
    import third_pass
    third_pass.verify(rows,revisions,suppress,hold)
    restore=sorted(set(guide['blocked'])-set(hold))
    dump(AUDIT/'rows.json',rows)
    dump(LOCAL/'review.json',dict(hold=list(hold),restore=restore,suppress=sorted(suppress),
         revisions=revisions,topics=[dict(subject=s,name=c,ids=ids) for (s,c),ids in topics.items()]))
    print('paused',hold,'restored',len(restore),'active',len((present|set(restore))-set(hold)),
          'hidden',len(suppress),'revisions',len(revisions))


if __name__=='__main__':
    if '--cached' not in sys.argv:
        base=Path(sys.argv[1])
        AUDIT.mkdir(exist_ok=True,parents=True)
        for y,items in sources(base):
            for idx,(_,path) in enumerate(items):
                (AUDIT/f'{y}-{idx}.txt').write_text(extract(path),encoding='utf8')
        green_keys.CACHE=AUDIT
        green_keys.build(base)
    summarize()
