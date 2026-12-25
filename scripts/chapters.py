"""Index the supplied study guides by source question, retaining all chapter links."""
from collections import Counter, defaultdict
from difflib import SequenceMatcher
from pathlib import Path
import gzip
import json
import re
import sys
import zipfile
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / 'src/local'
CACHE = ROOT / '.local/chapters.json'


def load(path):
    if str(path).endswith('.gz'):
        with gzip.open(path, 'rt', encoding='utf8') as f:
            return json.load(f)
    return json.loads(path.read_text(encoding='utf8'))


def dump(path, data):
    path.parent.mkdir(exist_ok=True, parents=True)
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode('utf8')
    if str(path).endswith('.gz'):
        path.write_bytes(gzip.compress(text, compresslevel=9, mtime=0))
    else:
        path.write_bytes(text)


def read(base):
    docs = {}
    for path in base.rglob('*.docx'):
        if path.name.startswith('~$'):
            continue
        with zipfile.ZipFile(path) as z:
            doc = ET.fromstring(z.read('word/document.xml'))
            rows = [''.join(t.text or '' for t in p.findall('.//{*}t')).strip()
                    for p in doc.findall('.//{*}p')]
            docs[path.relative_to(base).as_posix()] = [l for l in rows if l]
    dump(CACHE, docs)
    return docs


def parse(lines, *, review=False):
    answers = {}
    last = None
    for line in lines:
        m = re.fullmatch(r'第\s*(\d+)\s*题答案[：:]\s*([A-E]+)', line)
        if m:
            last = m[1]
            answers[last] = [m[2], '']
        elif '题答案' in line:
            last = None
        elif last and line.startswith('【解析】'):
            answers[last][1] = line[4:].lstrip(':： ')
    for i,line in enumerate(lines):
        m = re.fullmatch(r'(\d+)、(\d{4})N(\d+)([ABXC])(?:-(临床|基础))?\s+(.+)', line)
        if not m or m[1] not in answers:
            continue
        index,y,n,kind,branch,stem = m.groups()
        year,num = int(y),int(n)
        key,explain = answers[index]
        labels = ''
        options = []
        for item in lines[i+1:]:
            opt = re.fullmatch(r'([A-E])\.\s*(.+)',item)
            if not opt:
                break
            labels += opt[1]
            options.append(opt[2])
        if (labels not in ('ABCD','ABCDE') or len(set(options)) != len(options)
            or not set(key)<=set(labels) or len(set(key))!=len(key)
            or (not review and (kind=='X')!=(len(key)>1)) or not 1988<=year<=2026 or not 1<=num<=180
            or re.search(r'见图|如图|下图|图中|图示|题干缺|题干不|待补|�|缺图|^该患者|^该病人|^此患者|^上述患者',stem.replace("心电图示V","心电图显示V") if review else stem)
            or any('�' in v or re.fullmatch(r'[-—_…]+',v) for v in options)):
            continue
        suffix = '-clinical' if branch=='临床' else '-basic' if branch=='基础' else ''
        if year==2007 and num>150 and not suffix:
            continue
        yield dict(id=f'306-{year}-{num}'+suffix,year=year,number=num,stem=stem,choices=options,
                   correct=sorted(ord(c)-65 for c in key),guide=explain,kindCode=kind)


def natural(text):
    return [int(part) if part.isnumeric() else part for part in re.split(r'(\d+)',text)]


def similar(left,right):
    def norm(s):
        return re.sub(r'[\s，。、,.:：（）()]','',s).lower()
    return SequenceMatcher(None,norm(left),norm(right),autojunk=False).ratio()


def build(docs):
    entries = defaultdict(list)
    paths = {}
    for path,lines in docs.items():
        path = re.sub(r'\([123]\)(?=\.docx$)','',path.removeprefix('YKB分层真题/'))
        if path in paths and paths[path]==lines:
            continue
        paths[path] = lines
        subject,chapter,section,topic = path.split('/')
        if subject=='医学人文':
            subject='人文精神'
        for q in parse(lines):
            entries[q['id']].append((q,(subject,chapter,section,topic[:-5])))
    annual = {q['id']:q for file in LOCAL.glob('[0-9]*.json.gz')
              for bank in load(file) for q in bank['questions']}
    extra,notes,blocked,skipped = [],{},[],[]
    chapters = defaultdict(dict)
    for uid,items in entries.items():
        q = items[0][0]
        if any((q['stem'],q['choices'],q['correct'])!=(x['stem'],x['choices'],x['correct']) for x,_ in items):
            skipped.append(uid)
            continue
        if uid in annual:
            old=annual[uid]
            if (len(q['choices'])!=len(old['choices']) or similar(q['stem'],old['stem'])<.78
                or any(similar(a,b)<.63 for a,b in zip(q['choices'],old['choices']))):
                skipped.append(uid)
                continue
            if q['correct']!=old['correct']:
                blocked.append(uid)
                continue
        else:
            if q['year']==2024: # Retain the three-version check for this year.
                skipped.append(uid)
                continue
            extra.append(dict(id=uid,stem=q['stem'],year=q['year'],number=q['number'],
                              choices=q['choices'],correct=q['correct'],fromGuide=True,
                              hint='可以先排除不符合题干的选项。',reason='参考答案来自分层真题，尚未逐题核对。'))
        links=[]
        for _,(subject,chapter,section,topic) in items:
            title=' / '.join([subject,chapter,section,topic])
            if title not in links:
                links.append(title)
            chapters[(subject,chapter)][uid]=None
        notes[uid]=dict(links=links,guide=q['guide'],kindCode=q['kindCode'])
    rows=[dict(subject=s,name=c,ids=list(chapters[s,c]))
          for s,c in sorted(chapters,key=lambda k:natural('/'.join(k)))]
    dump(LOCAL/'guide.json',dict(extra=extra,notes=notes,blocked=blocked))
    dump(LOCAL/'topics.json.gz',rows)
    dump(ROOT/'.local/guide-audit.json',dict(blocked=blocked,skipped=skipped))
    print('paths',len(paths),'ids',len(entries),'annual',len(annual),'extra',len(extra),
          'matched',len(notes)-len(extra),'blocked',len(blocked),'unmatched',len(skipped))
    print(Counter(row['subject'] for row in rows),Counter(q['year'] for q in extra))
    print('multi links',sum(len(v['links'])>1 for v in notes.values()))


if __name__=='__main__':
    build(json.loads(CACHE.read_text(encoding='utf8')) if sys.argv[1]=='--cached' else read(Path(sys.argv[1])))
