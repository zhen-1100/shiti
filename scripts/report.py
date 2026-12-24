"""Generate a private offline comparison sheet. Documents never leave the computer."""
import json
from pathlib import Path

root=Path(__file__).resolve().parents[1]
rows=json.loads((root/'.local/audit/rows.json').read_text(encoding='utf8'))
out=root/'private/拾题-题目核对清单.html'
out.parent.mkdir(exist_ok=True)
items=[]
for uid,row in rows.items():
    a,b=row['pdf'],row['word']
    def option(q):
        if not q:return None
        return dict(text=(q.get('context','')+' '+q['stem']).strip(),options=q['choices'],
                    answer=''.join('ABCDE'[i] for i in q['correct']),
                    source=q.get('path') or '配套答案第 '+str(q['answerPage'])+' 页')
    location=row.get('location')
    left,right=option(a),option(b)
    if uid=='306-2023-97':
        left['source']='原卷第 11–12 页 · 聚英版第 18 页 · 分层答案 D'
    elif a and uid.startswith('306-2025-'):
        left['source']=f"回忆版第 {a['sourcePage']} 页 · 宏医解析第 {a['answerPage']} 页"
    elif a and a.get('sourcePage'):
        left['source']=f"年度题目第 {a['sourcePage']} 页 · "+left['source']
    check=row.get('check')
    pages=[]
    if check:
        year=uid[4:8]
        for label,edition,page in [('年度卷',0,location['page']),('配套标记',0 if year=='2026' else 1,check['page'])]:
            if not page:continue
            path=f'public/papers/{year}/{edition}/{page}.webp'
            if (root/path).is_file():
                pages.append([f'{label}第 {page} 页','../'+path])
    if not a and location:
        source=f"年度卷第 {location['page']} 页 · 题号定位，以下为识别片段"
        if check:
            source+=f" · {check['method']}"+(f"第 {check['page']} 页" if check['page'] else '')+f" · 标记 {check['mark']}（按来源自身顺序）"
        elif location['rawAnswer']:
            source+=f" · 解析第 {location['answerPage']} 页标 {location['rawAnswer']}（按解析自身顺序）"
        left=dict(source=source,text=location['snippet'],answer='',options=[])
    pair='两版可比对' if a and b else '仅定位年度题号' if location else '早于年度卷' if b else '缺分层原文'
    tags=['全部题目',pair]
    if check:
        tags=['全部题目','本轮复核',row['category']]
        if a:
            tags.append('历史判分' if row['category']=='答案冲突' else '年度选项修正')
            left['source']+=f" · 原标记 {check['mark']}"
    early=row.get('early')
    final=option(dict(row['final'],path='复核后采用的题目')) if row.get('final') else None
    if row.get('diffReview'):tags.append('311 题复核')
    if early:
        tags=['全部题目','早年公开核对',row['category']]
        if not early['paperMatched']:tags.append('年度题面未匹配')
        if early['number']!=int(uid[9:]):tags.append('题号已对齐')
        if row['category'] in ('公开试题改判','答案标记不同') or (row['decision']!='暂停' and (not early['paperMatched'] or uid=='306-1988-134')):tags.extend(['历史判分','重点核对'])
        left=dict(text=f"转载卷对应题号 {early['number']}。"+('' if early['annual'] else '未取得年度答案表对应项。'),
                  answer=early['annual'] or '',source='仅供对照，转载卷的选项顺序可能不同。',options=[])
    if row.get('urls'):tags.append('附公开资料')
    if row['decision']=='暂停':tags.append('暂停')
    if row['category'] in ('答案冲突','题干及答案差异','选项及答案差异'):tags.append('答案冲突')
    if row.get('hidden'):tags.append('隐藏解析')
    if '数字、符号或限定词差异' in row['reasons']:tags.append('数字或限定词')
    if row.get('assigned'):tags.append('补充章节')
    if row['category'].startswith(('顺序不同','已核对换序')):tags.append('换序已核')
    if location and not a and location['similarity']<.60:tags.append('题干需复看')
    if uid in ('306-2026-135','306-2023-97','306-2002-63','306-2026-156','306-2024-163','306-2026-42','306-2026-53'):tags.append('逐题确认')
    if '已按原图纠正答案识别' in row['reasons']:tags.append('识别修正')
    if '暂停' in tags or '逐题确认' in tags or row['reasons']:tags.append('重点核对')
    items.append(dict(id=uid[4:],pages=pages,urls=row.get('urls',[]),source=row['decision'],a=left,b=right,final=final,tags=tags,assigned=row.get('assigned'),
                      note=' · '.join(dict.fromkeys([row['category'],*row['reasons'],*([row['note']] if row.get('note') else [])])),
                      guide=b.get('guide') if b and row['reasons'] else ''))
references={
    1988:[('试题与答案解析','https://www.yeyulingfeng.com/wendang/91632634.html')],
    1989:[('试题','https://wenkum.suwen.cn/p-608375.html')],
    1990:[('试题','https://wenkum.suwen.cn/p-608379.html')],
    1991:[('试题','https://wenkum.suwen.cn/p-608376.html')],
    1992:[('试题上','https://www.med66.com/new/322a1287a2009/2009531liuru17924.shtml'),('试题下','https://www.med66.com/new/322a1287a2009/2009531liuru165723.shtml')],
    1993:[('试题','https://www.med66.com/new/322a1287a2009/2009526liuru11428.shtml')],
}
gaps=[]
for year in range(1988,1994):
    missing=[str(n) for n in range(1,151 if year==1988 else 161) if f'306-{year}-{n}' not in rows]
    if year!=1988:
        edition=[1405384,1405360,1405331,1405307,1405275][year-1989]
        references[year].append(('参考答案',f'https://kaoyan.eol.cn/shiti/zhuanyeke/201606/t20160601_{edition}_{13 if year<=1990 else 15}.shtml'))
    links='　'.join(f'<a href="{url}" target="_blank" rel="noreferrer">{name}</a>' for name,url in references[year])
    gaps.append(f'<b>{year} 年　{links}</b>未收录题号　'+'、'.join(missing))
items.sort(key=lambda r:('暂停' not in r['tags'],'逐题确认' not in r['tags'],'答案冲突' not in r['tags'],
                         -int(r['id'][:4]),int(r['id'].split('-')[1])))
html="""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>拾题 · 题目核对清单</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:24px 4%;max-width:1130px;background:#f3f7f5;color:#173c36;font:15px/1.7 system-ui,sans-serif}
h1{font-size:26px;letter-spacing:1px;margin:0}p{margin:6px 0 14px}header,small{color:#56736b}
nav{display:flex;gap:10px;align-items:center;position:sticky;top:0;background:#f3f7f5;padding:14px 0;flex-wrap:wrap;z-index:1}
select,input,button{background:white;font:inherit;color:inherit;border:1px solid #cbded8;padding:10px 12px;border-radius:10px}
input{flex:1;min-width:160px}article{background:white;border:1px solid #d5e6df;padding:20px;border-radius:16px;margin-bottom:18px;overflow-wrap:anywhere}
h2{display:flex;justify-content:space-between;flex-wrap:wrap;margin:0 0 6px;font-size:18px}strong{color:#126351}em{font-style:normal;color:#93460b}
section{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:13px}div{padding:15px;border-radius:10px;background:#f6f8f7}div.selected{background:#ecf6f1}
b{display:block;margin-bottom:9px}small{display:block;line-height:1.45;margin-top:12px}
summary,button{cursor:pointer}details{margin-top:14px}button{width:100%}main p{white-space:pre-wrap}a{color:#126351;overflow-wrap:anywhere}
@media(max-width:640px){section{grid-template-columns:1fr}article{padding:14px}nav{gap:6px}select,input{width:100%;padding:7px 9px}}
</style>
<header><h1>拾题 · 题目核对清单</h1>
<p>绿色底纹标示采用版本，绿色选项标示各版答案。按题库编号搜索，转载卷题号有差异时以卡片说明为准。</p>
<p>311 题复核中修正了 10 题的选项，另同步修正 2 道共用选项题。早年 924 题中有 8 题改判，106 题保留与分层版配套的答案，2 题暂停。网上转载卷未经官方认证。</p>
<details><summary>核对范围与局限</summary><p>311 题重点核对正确选项的文字。文本检出会忽略部分标点和空格。两版可比对表示双方都提取到题目和答案。早年题的答案标记一致不能证明题面完整或选项顺序一致，标记不同也可能来自换序或教材修订。历史答案仅用于试题计分，未做医学审定。部分资料为扫描识别结果。网络资料链接需联网访问。</p></details>

<details><summary>查看 1988–1993 年转载试卷与 26 个未收录题号</summary><p>GAPS_HERE</p></details></header>
<nav><select aria-label="筛选"></select><input type="search" aria-label="搜索" placeholder="输入 2026-156、题干或选项"><span></span></nav>
<main></main><button>再显示 20 题</button>
<script>
const rows=DATA_HERE,find=s=>document.querySelector(s),select=find('select'),input=find('input'),main=find('main'),more=find('button')
function add(parent,tag,text,cls=''){const el=document.createElement(tag);el.textContent=text;el.className=cls;parent.append(el);return el}
for(const tag of ['重点核对','暂停','逐题确认','答案冲突','识别修正','数字或限定词','隐藏解析','历史判分','附公开资料','本轮复核','年度选项修正','邻近位置检出答案选项','选项文本均检出','答案选项文本检出','311 题复核','复核选项修正','逐题说明','标点和单位','疑似识别或录入差异','不同表述','早年公开核对','公开试题改判','答案标记不同','年度与分层标记一致','年度题面未匹配','题号已对齐','逐题复核','两版可比对','缺分层原文','补充章节','换序已核','题干需复看','全部题目']){
 const n=rows.filter(r=>r.tags.includes(tag)).length;add(select,'option',tag+' · '+n).value=tag
}
function render(row){
 const el=add(main,'article',''),h=add(el,'h2',row.id.replace('-',' 年 第 ').replace('-basic',' 基础').replace('-clinical',' 临床')+' 题')
 const source=row.source,q=row.final||(source==='年度版'?row.a:row.b)
 add(h,source==='暂停'?'em':'strong',source==='暂停'?'暂停判分':'采用'+source+' · '+q.answer)
 add(el,'em',row.note)
 for(const url of row.urls){
  const link=add(el,'a','　查看资料 · '+new URL(url).hostname+(url.includes('medkaoyan.net')?' / '+url.split('/').at(-1):''))
  link.href=url;link.target='_blank';link.rel='noreferrer'
 }
 if(row.pages.length){
  const refs=add(el,'small','本机原图')
  for(const [title,url] of row.pages){
   const link=add(refs,'a','　'+title)
   link.href=url;link.target='_blank';link.rel='noreferrer'
  }
 }
 if(row.assigned)add(el,'small','按题意补充章节 · '+row.assigned+'（不计作分层来源）')
 if(row.id==='2026-135'){
 for(const [label,url] of [['国家卫健委诊疗指南 · 综合治疗原则','https://www.nhc.gov.cn/cms-search/downFiles/95b301aab5de437192f9fbda9baf522e.pdf#page=60'],['公开回忆版第 25 页','https://download.chinakaoyan.com/wwwfile/2025/20251222162266.pdf#page=25']]){
 const link=add(el,'a','　'+label)
 link.href=url;link.target='_blank';link.rel='noreferrer'
 }
 }
 if(row.id==='2023-97'){
 const link=add(el,'a','核对公开试题和答案 · 第 18 页')
 link.href='https://m.juyingonline.com/upload/202212/26/202212261549093580.pdf#page=18'
 link.target='_blank';link.rel='noreferrer'
 }
 if(row.id==='2002-63'){
 const ref=add(el,'a','研招网转载资料 · 例题 82')
 ref.href='https://yz.chsi.com.cn/kyzx/other/200706/20070605/919363.html'
 ref.target='_blank';ref.rel='noreferrer'
 }
 const cols=add(el,'section','')
 for(const [label,v] of [[row.final?'复核版':'年度版',row.final||row.a],['分层版',row.b]]){
  const box=add(cols,'div','',label===source?'selected':'')
  add(box,'b',label+(v?(v.answer?' · '+v.answer:' · 题号已定位'):' · 未匹配'))
  if(!v)continue
  add(box,'p',v.text)
  v.options.forEach((item,i)=>{const c='ABCDE'[i];add(box,v.answer.includes(c)?'strong':'span',c+'　'+item);add(box,'br','')})
  add(box,'small',v.source)
 }
 if(row.final&&row.a){const d=add(el,'details','');add(d,'summary','查看年度资料');add(d,'p',row.a.text);add(d,'small',row.a.source)}
 if(row.guide){const d=add(el,'details','');add(d,'summary','原始分层解析'+(row.tags.includes('隐藏解析')?'（答题页已隐藏）':''));add(d,'p',row.guide)}
}
let filtered,offset
function next(){filtered.slice(offset,offset+20).forEach(render);offset+=20;more.hidden=offset>=filtered.length}
function update(){const term=input.value.trim().toLowerCase()
 filtered=rows.filter(r=>r.tags.includes(select.value)&&(!term||[r.id,r.note,r.assigned,r.final?.text,...(r.final?.options||[]),r.a?.text,r.b?.text,...(r.a?.options||[]),...(r.b?.options||[])].join(' ').toLowerCase().includes(term)))
 main.replaceChildren();find('nav span').textContent=filtered.length+' 题';offset=0;next();window.scrollTo(0,0)}
select.onchange=update;input.oninput=update;more.onclick=next;update()
</script></html>"""
out.write_text(html.replace('GAPS_HERE','<br><br>'.join(gaps)).replace('DATA_HERE',json.dumps(items,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')),encoding='utf8')
print(out,len(items))
