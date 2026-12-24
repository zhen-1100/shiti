"""Reconcile visual answer keys, shared options and documented exceptions.
Scan pages and the local report remain private. Never infer a missing key from Word.
"""
import json
import re,unicodedata
from functools import lru_cache
from collections import Counter
import ink

OUT=ink.OUT
LETTERS='ABCDE'

@lru_cache(maxsize=None)
def raw(y,i=0):
    return (OUT/f'{y}-{i}.txt').read_text(encoding='utf8')

def norm(s):
    return re.sub(r'(?<!\d)\.|[。\s，,、:：;；()（）]', '', unicodedata.normalize('NFKC',s).translate(str.maketrans('‐‑–−﹣－','------'))).upper()

def nearby(uid,row):
    loc=row['location']
    i,j=loc['offset'],loc['limit']
    t=raw(int(uid[4:8]))
    if row['word']['kindCode'] in ('B','C'):
        # Shared lists appear above the pair. Avoid taking choices from the next group.
        s=t[max(i-550,0):i]
        starts=list(re.finditer(r'(?<![a-zA-Z])A\s*[\.．、 ]',s))
        if starts:s=s[starts[-1].start():]
        return s+t[i:min(j,i+len(row['word']['stem'])+9)]
    return t[i:j]

def compare(uid,r):
    s=norm(nearby(uid,r))
    choices=[norm(c) for c in r['word']['choices']]
    found=[bool(c and re.search(label+re.escape(c)+(r'(?![\d.])' if c[-1].isdigit() else ''),s)) for label,c in zip('ABCDE',choices)]
    return all(found),all(found[i] for i in r['word']['correct'])

# Independent readings of faint/clipped highlights, scan-layer omissions and
# conflicting keys, verified against crops of the numbered answer pages.
VISUAL=dict(item.split('=') for item in """
1994-25=C 1994-69=C 1994-93=A 1994-105=C 1994-107=C 1994-108=C 1994-114=C
1995-24=C 1995-120=C 1995-124=C 1995-129=C 1995-130=C 1995-134=D 1995-143=ABCD
1995-151=ACD 1995-157=ABC 1996-24=C 1996-58=D 1996-102=C 1996-120=C 1996-121=C
1996-143=AC 1997-52=C 1997-56=C 1997-57=C 1997-58=C 1997-63=C 1997-108=D
1997-110=D 1997-118=C 1997-121=C 1997-123=C 1997-128=C 1997-129=C 1997-156=ACD
1998-24=C 1998-120=C 1999-11=D 1999-24=C 1999-45=C 1999-49=D 1999-118=A
1999-151=ABC 1999-154=AB 2000-13=A 2000-23=D 2000-96=A 2000-98=D 2000-112=E
2000-147=ABC 2000-159=ABCD 2001-35=D 2001-83=B 2001-116=C 2001-128=C 2001-152=AB
2002-72=D 2002-91=D 2002-92=E 2002-96=C 2002-98=C 2002-102=C 2002-118=C
2002-122=C 2002-132=C 2002-138=C 2002-139=AB 2002-160=BCD 2003-39=C 2003-41=C
2003-44=C 2003-47=C 2003-82=C 2003-117=C 2003-118=A 2003-134=AD 2003-140=CD
2003-141=BCD 2003-143=ABCD 2003-144=ABD 2003-148=ABC 2003-149=ABCD 2003-150=ABD 2004-3=D
2004-7=C 2004-26=E 2004-115=C 2004-117=C 2004-118=D 2004-119=C 2004-123=C
2004-126=D 2004-127=C 2004-132=CD 2004-139=BCD 2005-9=A 2005-114=C 2005-144=ABC
2006-22=C 2006-31=A 2006-43=D 2006-53=B 2006-78=C 2006-129=BC 2006-132=ACD
2006-136=ABC 2006-137=AB 2006-139=AB 2006-140=ABC 2006-145=ACD 2006-147=AB 2006-148=ABCD
2006-149=ABCD 2007-26=C 2007-30=A 2007-68=C 2007-78=C 2007-155-clinical=C 2007-157-clinical=C
2007-164-clinical=C 2007-165-clinical=C 2007-176-clinical=A 2008-163=AC 2008-167=ACD 2009-24=C 2009-26=C
2009-94=C 2009-97=B 2009-117=D 2009-120=C 2009-149=C 2009-166=BCD 2010-40=C
2010-93=D 2010-96=D 2010-97=C 2010-101=C 2010-128=C 2010-142=C 2011-2=C
2011-16=C 2011-66=C 2011-67=C 2011-70=C 2011-71=C 2011-95=D 2011-113=A
2011-145=C 2011-148=C 2011-149=C 2011-150=D 2011-157=ACD 2011-161=ACD 2011-164=ABC
2011-165=ABCD 2012-54=C 2012-59=C 2012-63=B 2012-64=C 2012-76=C 2012-109=C
2012-110=D 2012-117=C 2012-120=C 2012-122=D 2012-124=C 2012-128=D 2012-130=C
2013-4=C 2013-30=B 2013-55=A 2013-92=C 2013-113=D 2013-160=ACD 2013-162=ACD
2014-9=C 2014-15=C 2014-18=C 2014-28=C 2014-31=C 2014-63=A 2014-72=C
2015-8=C 2015-12=B 2015-26=C 2015-58=D 2015-59=A 2015-61=D 2015-88=C
2015-91=C 2015-93=C 2015-94=D 2015-95=A 2015-101=A 2015-103=D 2015-106=C
2015-117=C 2015-140=C 2015-150=C 2015-153=AC 2015-154=AD 2015-157=ABD 2016-2=C
2016-10=D 2016-11=A 2016-17=D 2016-33=B 2016-52=A 2016-53=D 2016-67=C
2016-68=B 2016-71=C 2016-97=C 2016-98=B 2016-103=C 2016-104=D 2016-106=C
2016-109=B 2016-112=D 2016-114=D 2016-120=C 2016-121=C 2016-122=C 2016-124=C
2016-127=C 2016-132=A 2016-141=B 2016-160=ABC 2016-166=AD 2016-171=ACD 2016-178=ABC
2016-179=ABC 2017-18=B 2017-56=A 2017-77=C 2017-80=C 2017-84=D 2017-86=C
2017-89=C 2017-98=B 2017-99=B 2017-107=A 2017-125=C 2017-142=AB 2018-25=C
2018-40=B 2018-53=C 2018-61=B 2018-86=C 2018-154=ABC 2018-159=ABC 2018-162=AB
2018-164=ABC 2019-55=B 2019-79=C 2019-107=D 2019-117=C 2019-145=ABC 2019-153=ACD
2019-155=ABC 2019-156=ACD 2019-157=AC 1994-115=A 1995-119=C 1995-142=AD 1995-22=B
1995-37=B 1996-42=B 2004-76=D 2007-104=C 2007-131=ABC 2007-179-clinical=D 2007-180-clinical=D
2008-111=B 2009-111=C 2010-41=B 2011-108=A 2013-123=D 2013-83=D 2014-111=C
2014-117=A 2014-146=D 2015-139=D 2016-50=C 2019-36=C 2019-4=B
""".split())

def late_key(uid,loc):
    year,n=map(int,uid.split('-')[1:3])
    if year<=2022:
        text=raw(year,1)
        hits=list(re.finditer('标准答案',text))
        assert len(hits)==165,year
        offset=hits[n-1].end()
        m=re.match(r'[\s3】\]：:]*([A-D`]+)',text[offset:offset+13])
        if m:
            return m[1].replace(chr(96),''),text.count('\f',0,offset)+1
        # The searchable text skips a printed answer. Use separately cited keys.
        assert uid in ('306-2020-64','306-2022-49')
        return 'C',None
    if loc['rawAnswer']:
        return loc['rawAnswer'],loc['answerPage']
    if year==2023:
        text=raw(year,1)
        anchor,mark={75:('答案.A','A'),151:('151 关于慢性肺','AC')}[n]
        return mark,text.count('\f',0,text.index(anchor))+1
    assert uid=='306-2026-121'
    text=raw(year)
    i=text.index('【答案】D',text.index('121.含有二硫键'))
    return 'D',text.count('\f',0,i)+1


def evidence(focus):
    readings=json.loads((OUT/'ink.json').read_text())
    assert set(readings)=={k for k in focus if int(k[4:8])<2020}
    for uid,row in focus.items():
        data=readings.get(uid)
        if data:
            code=uid[4:]
            mark=VISUAL.get(code,data['mark'])
            assert (data['ok'] and data['mark']==mark) or code in VISUAL,uid
            page=data['page']
            method='原图复读' if code in VISUAL else '原图颜色提取'
        else:
            mark,page=late_key(uid,row['location'])
            method='年度资料' if page else '公开解析补核'
        assert mark and ''.join(c for c in LETTERS[:len(row['word']['choices'])] if c in mark)==mark,uid
        yield uid,dict(mark=mark,page=page,method=method)

# Cross-checks identify the historical marking scheme, not clinical advice.
LINKS={
  "1994-6": [
    "https://www.med66.com/new/201206/du201206284803.shtml"
  ],
  "1995-134": [
    "https://www.med66.com/new/201206/du201206289458.shtml"
  ],
  "1996-37": [
    "https://kaoyan.eol.cn/shiti/zhuanyeke/201606/t20160601_1405243_3.shtml"
  ],
  "1997-121": [
    "https://www.med66.com/new/201206/du201206287960.shtml"
  ],
  "1999-118": [
    "https://www.med66.com/new/201206/du201206288121.shtml"
  ],
  "1999-151": [
    "https://www.med66.com/new/201206/du201206288121.shtml",
    "https://pmc.ncbi.nlm.nih.gov/articles/PMC11104284/"
  ],
  "2000-112": [
    "https://www.med66.com/new/201206/du201206287394.shtml"
  ],
  "2000-147": [
    "https://www.med66.com/new/201206/du201206287394.shtml",
    "https://www.nhlbi.nih.gov/health/alpha-1-antitrypsin-deficiency"
  ],
  "2001-69": [
    "https://www.med66.com/new/201206/du201206285425.shtml"
  ],
  "2001-152": [
    "https://www.med66.com/new/201206/du201206285425.shtml"
  ],
  "2002-139": [
    "https://rasp.med66.com/html/2005/4/hu7374355115151450028470.html"
  ],
  "2002-160": [
    "https://rasp.med66.com/html/2005/4/hu7374355115151450028470.html"
  ],
  "2010-108": [
    "https://kaoyan.koolearn.com/20111221/643085_6.html"
  ],
  "2010-129": [
    "https://kaoyan.eol.cn/shiti/zhuanyeke/201606/t20160601_1404942_8.shtml"
  ],
  "2011-151": [
    "https://yzst.chsi.com.cn/kyzx/zyk/201101/20110118/161021814-5.html"
  ],
  "2012-114": [
    "https://yz.chsi.com.cn/kyzx/zyk/201201/20120112/276981192.html"
  ],
  "2012-120": [
    "https://yz.chsi.com.cn/kyzx/zyk/201201/20120112/276981192.html"
  ],
  "2014-63": [
    "https://kaoyan.xdf.cn/201611/10569561.html"
  ],
  "2015-61": [
    "https://www.med66.com/yixuekaoyan/ly1412287118.shtml"
  ],
  "2015-93": [
    "https://koolearn.com/shiti/dx-st-11464.html"
  ],
  "2015-154": [
    "https://info.medkaoyan.net/archives/6471/154"
  ],
  "2020-64": [
    "https://info.medkaoyan.net/archives/3888/13"
  ],
  "2021-159": [
    "https://m.hqwx.com/kaoyan-kaoshi/news/16093829834179.html",
    "https://medlineplus.gov/genetics/condition/liddle-syndrome/"
  ],
  "2022-49": [
    "https://static.kaoyan.cn/file/question/2022/09/07/955513febf79dfa96825e4e58d5e5f8c.pdf"
  ],
  "2023-120": [
    "https://m.juyingonline.com/upload/202212/26/202212261549093580.pdf"
  ],
  "2011-165": [
    "https://m.koolearn.com/kaoyan/20140625/821201.html"
  ]
}
# (printed key, exam key, note). Some publishers highlight a revised key
# but state the historical one explicitly in the adjacent commentary.
HISTORY={
    '1994-6':('D','D','年度卷 D 为 12，分层版 D 为 10。两版使用不同的 ATP 折算方法，按当年题面判分。'),
    '1995-134':('D','D','年度配套资料和医学教育网均列 D。分层版列 C，教材版本间有争议。'),
    '1997-121':('C','C','年度配套资料和医学教育网均列 C，分层版只选 A。'),
    '1999-118':('A','A','年度配套资料和医学教育网均列 A，分层版列 C。'),
    '1999-151':('ABC','ABC','历史试题计分包含 C。现行房颤指南对预激伴房颤有不同用药要求，切勿据此用药。'),
    '2000-112':('E','E','配套资料和公开试题列 E。分层解析也注明当年答案为 E，但其答案栏已改为 C。'),
    '2000-147':('ABC','ABC','历史答案未选 D。分层版列 ABCD，旧题的排除理由不适用于现行医学判断。'),
    '2001-152':('AB','AB','年度配套资料和公开试题列 AB。分层版按另一组阈值选 ABCD。'),
    '2002-139':('AB','ABC','年度解析标色为 AB，正文明确原答案为 ABC。公开试题和分层版也列 ABC。'),
    '2002-160':('BCD','BCD','年度配套资料与公开试题列 BCD，配套正文和分层版另有 BC 的解释。'),
    '2011-165':('ABCD','ABCD','配套资料按四型列 ABCD。分层版和新东方公开解析列 ABC，分类口径有差异。'),
    '2012-120':('C','C','年度配套资料列 C，研招网收录的解析与分层版均列 D。沿用年度版，尚未核实官方评分。'),
    '2014-63':('A','A','年度资料按旧版标准列 A，分层版列 B。仅用于复原当年考试。'),
    '2015-154':('AD','AD','两份解析均注明原答案为 AD，分层版按新版教材列 ABD。'),
    '2021-159':('ACD','ACD','年度答案栏及两版解析记载的原答案为 ACD。公开解析和分层版选 AD，对 C 有争议。'),
}
REORDER=set("""
2004-26 2015-58 2015-59 2015-61 2015-94 2015-157
2016-10 2016-11 2016-17 2016-33 2016-52 2016-53 2016-68 2016-97 2016-98 2016-132 2016-141 2016-171
2017-18 2017-56 2017-98 2017-107 2017-142 2018-40 2018-61 2018-86
2019-55 2019-79 2019-107 2023-120
""".split())
NOTES={
    '1996-37':'年度卷与配套解析的选项顺序有差异。按“骨折愈合再建”核对，保留分层版 B。',
    '2010-108':'年度文字层重复出现 D。配套答案和分层版 B 均对应尿白蛋白排泄率。',
    '2010-129':'年度文字层重复出现 D。配套答案和分层版 B 均对应脂肪酰 CoA。',
    '2011-151':'年度文字层重复出现 C，参照配套答案和分层版保留 ABD。',
    '2012-114':'研招网收录的解析也注明答案应为 A。保留与选项相符的诊断提问。',
    '2015-93':'配套资料的标色与正文不一致，按答案内容保留分层版 C，避免将原卷 C 错配。',
    '2020-64':'配套文本未读出答案字母，医学考研网解析与分层版均为 C。',
    '2022-49':'配套文本未读出答案字母，公开试题答案与分层版均为 C。',
}
LINKS.update({
  "1994-35": [
    "https://vedio.koolearn.com/upload/vedio/material/kaoyanzt/1994kyxyzh_da.pdf"
  ],
  "1994-115": [
    "https://vedio.koolearn.com/upload/vedio/material/kaoyanzt/1994kyxyzh_da.pdf"
  ],
  "1994-116": [
    "https://vedio.koolearn.com/upload/vedio/material/kaoyanzt/1994kyxyzh_da.pdf"
  ],
  "1995-11": [
    "https://www.med66.com/new/201206/du201206289458.shtml"
  ],
  "1996-102": [
    "https://www.chinakaoyan.com/info/article/id/10057.shtml"
  ],
  "1997-48": [
    "https://www.kaowang.cn/test/kaoshi/12446.html"
  ],
  "1997-156": [
    "https://kaoyan.eol.cn/fu_xi/zhuan_ye_ke/201209/t20120912_842393_7.shtml"
  ],
  "1998-107": [
    "https://info.medkaoyan.net/archives/7487/108"
  ],
  "2004-81": [
    "https://kaoyan.eol.cn/fu_xi/zhuan_ye_ke/201209/t20120912_842376_3.shtml"
  ],
  "2019-27": [
    "https://info.medkaoyan.net/archives/3894/6"
  ],
  "2021-59": [
    "https://m.hqwx.com/kaoyan-kaoshi/news/16093809295957.html"
  ]
})
# These changes were checked against the annual option lists, including
# both halves of a shared pair. The answer letter itself does not change.
WORDING={
    '1994-35':{2:('抗原识别','SIg')},
    '1994-115':{1:('肛周疼痛','肛周肿痛')},
    '1994-116':{1:('肛周疼痛','肛周肿痛')},
    '1995-11':{1:('尿胆素','胆色素'),3:('胆汁酸','胆汁酸盐')},
    '1996-102':{2:('氮气栓塞','空气栓塞')},
    '1997-156':{0:('40岁','45岁'),1:('（++）','（+）')},
    '2004-81':{3:('钼钯','钼靶')},
}
NOTES.update({
    '1997-48':'年度文字层漏掉 E，已按公开试题和分层版核对该项。',
    '1998-107':'年度文字层漏掉 D，公开解析与分层版均为饥饿试验。',
    '2004-14':'选项分散在同页不同文本块，复核 E 为 99%。',
    '2004-15':'选项分散在同页不同文本块，复核 D 为胰高血糖素。',
    '2009-104':'年度 B 用升降箭头，分层版用文字，三个指标顺序相同。',
    '2021-59':'年度文字层丢失下标，按公开解析核对 C 对应 T₁₀。',
    '2021-162':'A、B 位置互换，两项均入选，答案仍为 ABD。',
})
for n in (11,18,23,45,64,96,137,142,143,144,146,147,149,161,162):
    NOTES[f'2019-{n}']='已复看年度卷原图，核对所选内容。'+('两项互换位置，不影响判分。' if n in (137,162) else '')

LINKS.update({
  "1997-153": [
    "https://koolearn.com/shiti/dx-st-10201.html"
  ],
  "2005-133": [
    "https://kaoyan.eol.cn/shiti/zhuanyeke/201606/t20160601_1405102_8.shtml"
  ],
  "2009-158": [
    "https://www.qingsuyun.com/lib/d/6001203700040031000600020003/p4/"
  ],
  "2023-48": [
    "https://m.juyingonline.com/upload/202212/26/202212261549093580.pdf#page=8"
  ],
  "2025-3": [
    "https://www.shuobo77.com/htgl/uploads/691d2c8ca7de2.pdf#page=1"
  ],
  "2025-74": [
    "https://www.shuobo77.com/htgl/uploads/691d2c8ca7de2.pdf#page=11"
  ],
  "2021-165": [
    "https://koolearn.com/shiti/dx-st-12587.html"
  ]
})
NOTES.update({
    '2005-133':'年度文本的撇号和数字错位，保留分层版磷酸二酯键的写法。',
    '2009-158':'年度原页 C、D 的方向重复，保留分层版分别标出的两个方向。',
    '2023-48':'年度文字层的比较符号识别不全，分层版与聚英版对应数值一致。',
    '2025-74':'两版提问不同，参考选项均指向限制性改变及弥散功能减低。',
    '2019-97':'原图 C 为 1500 ml，文本层将开头的 1 读成字母。',
    '2019-154':'原图 D 的数值和单位与分层版对应。',
    '2020-7':'分层版 0.9 对应年度卷的 90%。',
})
# Full replacements when the units, comparison signs or distractors differ.
REFORMAT={'1997-153','2021-165','2025-3'}
def restore_wording(uid,row,info):
    loc=row['location']
    s=raw(int(uid[4:8]))[loc['offset']:loc['limit']].split('2021年临床医学综合能力')[0]
    s=re.sub(r'^\s*\d+\s*[.．]\s*','',s)
    stem,*choices=[''.join(c.split()) for c in re.split(r'(?<![a-zA-Z])[A-D][.．]',s)]
    assert len(choices)==4 and all(choices) and len(choices[-1])<45,uid
    if uid=='306-1997-153':
        assert '15vol' in choices[0] and '5mEq' in choices[3]
        choices[1]=choices[1].replace('7．l','7.1')
    if uid=='306-2021-165':
        assert all('≥6周' in choice for choice in choices)
    return dict(stem=stem,choices=choices,correct=row['word']['correct'],context='',
                sourcePage=loc['page'],answerPage=info['page'])

def option_edit(uid,row,info):
    loc=row['location']
    word=row['word']
    choices=word['choices'][:]
    ref=norm(nearby(uid,row))
    for index,(old,new) in WORDING[uid[4:]].items():
        assert old in choices[index] and norm(new) in ref,uid
        choices[index]=choices[index].replace(old,new)
    return dict(stem=word['stem'],context=word.get('context',''),choices=choices,correct=word['correct'],
                sourcePage=loc['page'],answerPage=info['page'])

def annual_item(uid,row,page,key):
    # Read complete A/X items from the year booklet. For shared lists, the
    # four manually compared groups have the same wording as the guide.
    loc=row['location']
    word=row['word']
    s=raw(int(uid[4:8]))[loc['offset']:loc['limit']]
    s=re.sub(r'^\s*\d+\s*[.．、]\s*','',s)
    s=s.split('二、B')[0]
    if word['kindCode'] in ('B','C'):
        stem=s.split('A．')[0].strip()
        choices=word['choices'][:]
        for c in choices:
            start=loc['offset']
            assert norm(c) in norm(raw(int(uid[4:8]))[start-240:start]),uid
    else:
        pattern=r'[A-E] +' if uid=='306-2015-154' else r'[A-E][.．]'
        fields=re.split(pattern,s)
        stem,choices=fields[0],fields[1:]
    stem=''.join(stem.split()).replace('类及','累及')
    choices=[''.join(c.split()).replace('．','.') for c in choices]
    assert len(choices)==len(word['choices']) and all(choices),uid
    if uid=='306-2002-160':
        choices[2]=choices[2].replace('2-5','2～5')
    if uid!='306-1994-6':
        assert [norm(c) for c in choices]==[norm(c) for c in word['choices']],(uid,choices,word['choices'])
    else:
        assert choices==['2','4','8','12','16']
    context=''
    if uid=='306-2012-120':
        section=raw(2012)[loc['offset']-420:loc['offset']]
        context=''.join(section.split('题共用题干）')[-1].split('118.')[0].split())
        context=context.replace('髖','髋').replace('毛躁','毛糙')
        assert context.startswith('男性') and context.endswith('变窄。')
    assert stem and len(stem)<130,(uid,stem)
    return dict(stem=stem,context=context,choices=choices,correct=[LETTERS.index(c) for c in key],
                sourcePage=loc['page'],answerPage=page)

def verify(rows,revisions,suppress):
    focus={k:r for k,r in rows.items() if r.get('location') and not r['pdf']}
    assert len(focus)==2661
    for code,urls in LINKS.items():
        rows['306-'+code]['urls']=urls
    for uid,info in evidence(focus):
        code=uid[4:]
        row=focus[uid]
        word=row['word']
        chosen=''.join(LETTERS[i] for i in word['correct'])
        mark=info['mark']
        row['check']=info
        loc=row['location']
        if word['kindCode'] in ('B','C'):
            loc['snippet']=' '.join(nearby(uid,row).split())[:620]
        if code in HISTORY:
            expected,key,note=HISTORY[code]
            assert expected==mark,uid
            item=annual_item(uid,row,info['page'],key)
            row.update(pdf=item,decision='年度版',hidden=True,category='答案冲突',note=note)
            row['reasons'].append('已核对历史判分')
            suppress.add(uid)
            message='按 '+code[:4]+' 年试题计分。'+note
            revisions.setdefault(uid,{}).update(item,fromGuide=False,examNote=message,reason=message,guide='')
        elif code in WORDING or code in REFORMAT:
            assert chosen==mark,uid
            item=(restore_wording if code in REFORMAT else option_edit)(uid,row,info)
            note='按年度卷核对选项，保留原判分。'
            if code in REFORMAT:
                note={'1997-153':'按年度卷恢复旧计量单位，本题仅用于历史考试练习。',
                      '2021-165':'按年度卷恢复“至少”和大于等于号。',
                      '2025-3':'年度版和公开回忆版均标 D，按年度版整题保留。'}[code]
            row.update(pdf=item,decision='年度版',category='年度选项修正',note=note,hidden=True)
            row['reasons'].append('选项文字有差异')
            suppress.add(uid)
            revisions.setdefault(uid,{}).update(item,fromGuide=False,reason=note,guide='')
        elif code in REORDER:
            assert chosen!=mark,uid
            row['category']='已核对换序，答案内容相符'
            row['note']='按选项内容核对，保留分层顺序。所选内容为'+'、'.join(word['choices'][i] for i in word['correct'])+'。'
        else:
            assert chosen==mark,(uid,chosen,mark)
            full,answer=compare(uid,row)
            if not answer:
                t=raw(int(uid[4:8]))
                region=norm(t[max(0,loc['offset']-(330 if word['kindCode'] in 'BC' else 0)):min(loc['limit'],loc['offset']+420)+145])
                if all(LETTERS[i]+norm(word['choices'][i]) in region for i in word['correct']):
                    row['category']='邻近位置检出答案选项'
                    if code not in NOTES:continue
            row['category']=('选项文本均检出' if full else '答案选项文本检出' if answer else '仅答案字母相符')
            if code in NOTES:
                row.update(note=NOTES[code],category='逐题复核')
    assert all(rows['306-'+c]['check'] for c in HISTORY.keys()|REORDER|NOTES.keys()|REFORMAT|WORDING.keys())
    print('Second pass',Counter(r['category'] for r in focus.values()))
