"""Offline third review. Inputs and generated evidence stay under .local/audit."""

import difflib
import json
import re
import unicodedata
from collections import Counter
from functools import lru_cache

import second_pass as sp

out = sp.OUT
web = json.loads((out / "public1.json").read_text(encoding="utf8"))


@lru_cache(None)
def keymap(y):
    ps = web[str(y)]
    result = {}
    for p, b in ps.items():
        if int(p) < (13 if y <= 1990 else 15):
            continue
        b = b.replace("63．B 44．C", "63．B 64．C").replace("l22．ABC", "122．ABC")
        b = b.replace("ll7．", "117．")
        for m in re.finditer(
            r"(?<!\d)(\d{1,3})\s*[.．、]?\s*([A-E]{1,5})(?![A-Za-z])", b, re.MULTILINE
        ):
            n = int(m[1])
            if y != 1988 or (int(p) - 13) * 20 < n <= (int(p) - 12) * 20:
                result[n] = m[2]
    if y == 1988:
        # A second transcription includes the four missing blocks of the same answer table.
        text = read("yy88").split("试题答案")[-1].replace("ll7．A", "117．A")
        extra = {
            int(n): k.upper()
            for n, k in re.findall(r"(?<![\d.])(\d+)\s*[．.]\s*([A-Ea-e])\b", text)
        }
        assert all(extra.get(n, k) == k for n, k in result.items())
        result.update(extra)
        assert set(result) == set(range(1, 151)), set(range(1, 151)) - set(result)
    return result


def refn(y, n):
    if y == 1989:
        if n == 67:
            return 12
        if 12 <= n <= 66:
            return n + 1
    return n


def legacy(k):
    y, n = map(int, k.split("-")[1:3])
    num = refn(y, n)
    key = keymap(y).get(num)
    if y == 1988 and num >= 98 and key:
        key = {"A": "ABC", "B": "AC", "C": "BD", "D": "D", "E": "ABCD"}[key]
    return key


arc = out / "archive"


@lru_cache(None)
def read(tag):
    f = arc / (tag + ".txt")
    return f.read_text(encoding="utf8") if f.is_file() else ""


def med(y, n):
    t = read(f"m{y % 100}p{n}")
    b = read(f"m{y % 100}p{n + 1}")
    mat = re.search(
        rf"\b{n}\s*[.．]\s*{y}N0*{n}\s*[AXBC](.*?)(?:赞\(|微海报|分享|下一页|上一篇|猜你喜欢|$)",
        t,
        re.DOTALL | re.IGNORECASE,
    )
    ans = re.search(r"正确答案\s*[\]】]\s*([A-E]{1,5})", b[:65])
    return (mat[1].strip() if mat else ""), (ans[1] if ans else "")


def norm(s):
    return re.sub(
        r"[^0-9A-ZΑ-Ω\u4e00-\u9fff+<>=≤≥%/-]",
        "",
        unicodedata.normalize("NFKC", s).upper().replace("粘", "黏").replace("－", "-"),
    )


def match(a, b):
    return difflib.SequenceMatcher(None, norm(a), norm(b), autojunk=False).ratio()


def src(y):
    if y == 1988:
        return read("yy88").split("试题答案")[0].replace("4．决定A", "43．决定A")
    if y in (1989, 1990, 1991):
        t = (
            read("cp-608376.html" if y == 1991 else "s" + str(y % 100))
            .split("资源描述")[-1]
            .split("展开")[0]
        )
        t = re.sub(r"\n\d+、", "", t)
        t = t.replace("123 T3 制试验", "122 T3 制试验")
        t = t.replace("100运载一碳", "109运载一碳").replace(
            "加快154未结合", "加快 154未结合"
        )
        t = t.replace("72 30 岁，男性", "72 三十岁，男性")
        t = re.sub(r"淘宝旺\s*旺.{0,15}?2015", "", t)
        return t
    if y == 1992:
        t = (
            (read("med92a") + "\n" + read("med92b"))
            .replace("医`学教`育网搜`集整理", "")
            .replace("医学=教育网搜=集整理", "")
        )
        t = t.replace("130.口服降糖药", "131.口服降糖药")
        return re.sub(r"(?m)^(18|19|40|126)(?=[\u4e00-\u9fff])", r"\1.", t)
    if y == 1993:
        return read("med93")
    return "\n".join(
        t for p, t in web[str(y)].items() if int(p) < (13 if y <= 1990 else 15)
    )


@lru_cache(None)
def split(y):
    t = (
        unicodedata.normalize("NFKC", src(y))
        .split("试题答案")[0]
        .replace("123.T3制试验", "122.T3制试验")
    )
    if y in (1989, 1990, 1991):
        ms = list(
            re.finditer(
                r"(?<!\S)([1-9]\d{0,2})[.、]?\s*(?=[\u4e00-\u9fffA-Za-z（(])", t
            )
        )
    else:
        ms = list(re.finditer(r"(?m)^\s*(\d{1,3})[.、]\s*", t))
    pos = {}
    for m in ms:
        n = int(m[1])
        if n > 160:
            continue
        if y in (1989, 1990, 1991):
            if (
                n in pos
                and n > 1
                and n - 1 in pos
                and pos[n - 1].start() > pos[n].start()
            ):
                pos[n] = m
            if n > 5 and n > max(pos, default=0) + 4:
                continue
        if n in pos:
            if y == 1989 and n == 30 and t[m.end() :].startswith("糖尿病毛细"):
                pos[n] = m
            continue
        pos[n] = m
    out = {}
    for n, m in pos.items():
        j = min(
            [mm.start() for nn, mm in pos.items() if nn > n and mm.start() > m.start()]
            + [len(t)]
        )
        out[n] = t[m.end() : j].strip()
    return out


def eol(y, p):
    page = [1405393, 1405384, 1405360, 1405331, 1405307, 1405275][y - 1988]
    return (
        "https://kaoyan.eol.cn/shiti/zhuanyeke/201606/t20160601_"
        + str(page)
        + ("_" + str(p) if p else "")
        + ".shtml"
    )


def medurl(y, n):
    return (
        "https://info.medkaoyan.net/archives/"
        + str([7907, 7904, 7887, 7880, 7822, 7772][y - 1988])
        + ("/" + str(n) if n > 1 else "")
    )


def question_url(y, n):
    if y == 1988:
        return "https://www.yeyulingfeng.com/wendang/91632634.html"
    if y == 1989:
        return "https://wenkum.suwen.cn/p-608375.html"
    if y == 1990:
        return "https://wenkum.suwen.cn/p-608379.html"
    if y == 1991:
        return eol(
            y,
            (n - 1) // 10 if n <= 90 else 9 if n <= 112 else max(10, (n - 1) // 10 - 1),
        )
    if y == 1992:
        return "https://www.med66.com/new/322a1287a2009/" + (
            "2009531liuru17924.shtml" if n <= 80 else "2009531liuru165723.shtml"
        )
    return "https://www.med66.com/new/322a1287a2009/2009526liuru11428.shtml"


def text_match(stem, v):
    x = norm(stem)
    return match(x, norm(v)[: len(x)])


def answer(q):
    return "".join("ABCDE"[i] for i in q["correct"])


def amend(uid, r, revisions, suppress, updated, explanation, source, flag=False):
    q = r["word"]
    item = {
        field: q[field]
        for field in ("stem", "choices", "correct", "context")
        if field in q
    }
    item.update(updated)
    item.setdefault("context", "")
    key = answer(item)
    assert (
        key
        and len(item["choices"]) in (4, 5)
        and max(item["correct"]) < len(item["choices"])
    )
    r.update(decision="复核版", final=item, hidden=True)
    suppress.add(uid)
    entry = revisions.setdefault(uid, {})
    entry.update(item, guide="", reason=explanation)
    if flag:
        entry["examNote"] = "按历史试题计分。" + explanation
    r["reasons"].append(source)


# Different answer orders, outdated keys and changes between printings are
# recorded separately. Never project a letter onto a different option list.
OVERRIDES = {
    "1988-93": ("B", "两份公开答案均选 B。分层版将其他合并情况也纳入考虑，选 C。"),
    "1989-153": (
        "AC",
        "中国教育在线列 AC，分层版列 ACD。另一份解析把相反的两项同时选入，采用年度转载答案。",
    ),
    "1990-107": ("A", "公开年度卷与医学考研网均选 A，分层解析也记载原答案为 A。"),
    "1990-141": (
        "ABC",
        "两份历史资料均标 ABC。题目反映旧版急救考法，不能用作当前操作指引。",
    ),
    "1991-8": ("D", "两份公开题干均问错误项，选 D。分层版把提问改为选择正确项。"),
    "1992-71": ("E", "年度公开答案和分层解析记载的原答案均为 E。仅供历史试题复习。"),
    "1993-30": ("A", "两份公开答案均标 A，分层资料按另一版分类选 B。"),
    "1993-112": ("B", "年度转载答案和医学考研网均标 B，分层版标 C。"),
}


def review_early(uid, r, revisions, suppress, hold):
    code = uid[4:]
    y, n = map(int, code.split("-"))
    pub = refn(y, n)
    q = r["word"]
    old = answer(q)
    table = legacy(uid)
    full = split(y).get(pub, "")
    alt, modern = med(y, n)
    first = text_match(q["stem"], full)
    second = match(q["stem"], alt.split("\n")[0])
    if y == 1991 and first < 0.58:
        # Compare the other annual transcription where available.
        original = "\n".join(b for p, b in web["1991"].items() if int(p) < 15)
        fragment = re.search(r"(?m)^" + str(n) + r"[．.]([^\n]+)", original)
        if fragment and text_match(q["stem"], fragment[1]) >= 0.58:
            first = text_match(q["stem"], fragment[1])
            full = fragment[1]
    if code in ("1988-86", "1988-87"):
        common = (
            split(y).get(85, "").partition("下面分别表示")[2].partition("下列各题")[0]
        )
        first = text_match(q["stem"], "下面分别表示" + common + full)
    if code == "1991-20":
        first = text_match(q["stem"], full.replace("甲状旁腺素", "PTH"))
    if code == "1989-72":
        first = text_match(q["stem"], full.replace("三十岁", "30岁"))
    if code == "1992-109" and full.startswith("胃癌"):
        first = 1
    has_paper = first >= 0.58
    has_alt = second >= 0.58
    assert has_paper or has_alt, (uid, full[:24], alt[:24])
    conflict = code in ("1991-41", "1991-137")
    if conflict:
        has_paper = False
    # The next study page contains the explanation for the preceding question.
    modern = modern if has_alt or code in ("1990-51", "1990-59") else ""
    if has_paper and y == 1988:
        page = next(
            (
                int(p)
                for p, b in web["1988"].items()
                if int(p) < 13 and re.search(r"(?m)^" + str(n) + r"[.．、]", b)
            ),
            None,
        )
        url = eol(y, page) if page is not None else question_url(y, n)
    else:
        url = question_url(y, pub)
    links = [url] if has_paper or conflict else []
    if y == 1991:
        page = next(
            (
                int(p)
                for p, b in web["1991"].items()
                if int(p) < 15 and re.search(r"(?m)^" + str(n) + r"[．.]", b)
            ),
            None,
        )
        links = [eol(y, page)] if page is not None else []
        links.append("https://wenkum.suwen.cn/p-608376.html")
        if n == 137:
            links.append(question_url(1992, 137))
    if y == 1988 and str(13 + (n - 1) // 20) not in web[str(y)]:
        links.append(question_url(y, n))
    elif table:
        links.append(
            eol(y, 13 + (n - 1) // 20 if y == 1988 else 13 if y <= 1990 else 15)
        )
    if has_alt:
        links.append(medurl(y, n))
    if modern:
        links.append(medurl(y, n + 1))
    note = []
    if pub != n:
        note.append(
            f"年度转载卷第 {pub} 题对应分层第 {n} 题，按题干匹配，保留原练习编号。"
        )
    if y == 1988 and n >= 98 and table:
        note.append("K 型题按组合换算，原标记 " + keymap(y)[n] + "。")
    if code in ("1991-64", "1991-122"):
        note.append("转载表误排题号，按前后题号复位。")
    if code == "1988-44":
        note.append(
            "转载卷漏题，答案解析在谈上一题的抗原。采用医学考研网和分层版一致的题目与答案。"
        )
    if code == "1988-72":
        links.append(eol(y, 7))
    if code == "1988-72":
        note.append("转载题干多出“慢性期”这一限定，答案不能直接套用。")
    if code == "1988-110":
        note.append("年度版因子编号有残字且排列不同，不能按字母套用。")
    if code == "1988-133":
        note.append(
            "转载卷没有本题，答案表解析也指向别题。按分层和逐题版练习，原卷归属未证实。"
        )
    if code == "1988-134":
        note.append("转载卷选项串入食管手术，保留分层版与逐题解析一致的选项。")
    if code == "1989-102":
        note.append("转载卷写肾小球肾病，分层版与逐题解析写肾病综合征，保留后者。")
    if code == "1989-109":
        note.append("转载卷在 108 和 110 之间误排为 100，结合前后题复位。")
    if code == "1991-148":
        note.append("转载版表述为上行网状结构，保留完整的分层题面。")
    if code == "1992-160":
        note.append("转载版题干仅到“下列那些疾患”，按逐题版和分层版补全提问。")
    if code == "1992-131":
        note.append("转载试题将 130 题号重复两次，按相邻编号复位。")
    if code == "1988-137":
        note.append("年度表的组合与该表下所列解析不一致，解析列出前三项。")
    if code == "1991-29":
        note.append("另一版 B 的离子不同，采用与年度答案相符的分层题面。")
    if not has_paper and not conflict:
        note.append("年度题干未可靠匹配，另与公开逐题版比对题面。")
    if table:
        note.append("年度转载答案 " + table + "。")
    if modern:
        note.append("医学考研网答案 " + modern + "。")
    evidence = "年度与分层标记一致"
    if conflict:
        reason = "转载卷问休克，分层版和医学考研网重复了第 26 题的肠结核题，转载选项也有残字。缺少可靠原卷，暂不判分。"
        if code == "1991-137":
            reason = "年度转载题为内源性哮喘，选项含残缺受体符号。分层题与 1992 年第 137 题相同，不能跨题套用 ABC。暂不判分。"
            assert "内源性哮喘" in full
        r["decision"] = "暂停"
        hold[uid] = reason
        evidence = "题面冲突"
        note.append(reason)
    elif code in OVERRIDES:
        key, reason = OVERRIDES[code]
        assert key == table and key != old and (modern == key or code == "1989-153")
        update = {"correct": ["ABCDE".index(c) for c in key]}
        if code == "1991-8":
            assert "错误" in full and "错误" in alt
            update.update(
                stem=q["stem"].replace("正确", "错误"),
                choices=[q["choices"][0].removeprefix("只"), *q["choices"][1:]],
            )
        if code == "1992-71":
            update["choices"] = [q["choices"][0].removeprefix("人"), *q["choices"][1:]]
        amend(uid, r, revisions, suppress, update, reason, "公开试题复核改判", True)
        note.append(reason)
        evidence = "公开试题改判"
    elif table and table != old:
        assert modern == old, (uid, modern, table, old)
        evidence = "答案标记不同"
        note.append("两版答案标记不同。保留与分层版题面配套的答案，未认定官方评分。")
        r["hidden"] = True
        suppress.add(uid)
        msg = "按本题选项计分。公开资料存在版本差异，采用与分层版一致的参考答案。"
        revisions.setdefault(uid, {}).update(examNote=msg, guide="", reason=msg)

    elif not has_paper or code == "1988-134":
        msg = "按分层版与公开逐题版计分。年度转载题面缺失或有差异，无法确认原卷文字。"
        if code == "1988-133":
            msg = "按分层版与公开逐题版计分。年度转载卷缺失此题，原卷归属未确认。"
        r["hidden"] = True
        suppress.add(uid)
        revisions.setdefault(uid, {}).update(examNote=msg, guide="", reason=msg)
    r.update(
        early={
            "paperMatched": has_paper,
            "number": pub,
            "annual": table,
            "study": modern,
            "match": round(max(first, second), 3),
        },
        urls=list(dict.fromkeys(links)),
        category=evidence,
        note=" ".join(note),
    )


SUPPORT = {
    "1998-20": "https://www.51test.net/show/2604195.html",
    "1998-105": "https://kaoyan.eol.cn/shiti/zhuanyeke/201606/t20160601_1405223_6.shtml",
    "1998-146": "https://kaoyan.eol.cn/fu_xi/zhuan_ye_ke/201209/t20120912_842392_7.shtml",
    "2000-55": "https://kaoyan.eol.cn/shiti/zhuanyeke/201606/t20160601_1405218_3.shtml",
    "2005-109": "https://kaoyan.eol.cn/shiti/zhuanyeke/201606/t20160601_1405102_7.shtml",
    "2006-82": "https://kaoyan.eol.cn/shiti/zhuanyeke/201606/t20160601_1405088_5.shtml",
    "2007-118": "https://www.htkaoyan.com/nd.jsp?id=30208",
    "2007-166-basic": "https://kaoyan.eol.cn/shiti/zhuanyeke/201606/t20160601_1405065_13.shtml",
    "2009-138": "https://www.chinakaoyan.com/info/article/id/9984.shtml",
    "2010-41": "https://kaoyan.koolearn.com/20111221/643085_2.html",
    "2010-160": "https://kaoyan.eol.cn/shiti/zhuanyeke/201606/t20160601_1404942_12.shtml",
    "2014-87": "https://mtk.mxqe.com/test/lianxi/12545.html",
    "2016-26": "https://info.medkaoyan.net/archives/3903/6",
    "2016-137": "https://file.xdf.cn/uploads/151228/865_1512281629047ZdTeKprpUR2iAJV.pdf#page=7",
    "2016-152": "https://kaoyan.eol.cn/fu_xi/zhuan_ye_ke/201512/t20151227_1352003_15.shtml",
    "2017-101": "https://officialxuefucom.oss-cn-beijing.aliyuncs.com/u/cms/beijing/202008/17133333iutn.pdf#page=28",
    "2017-123": "https://www.wendu.com/uploadfile/2017/1102/20171102110616311.pdf#page=18",
    "2018-4": "https://info.medkaoyan.net/archives/3897",
    "2019-148": "https://ncbi.nlm.nih.gov/medgen/90717",
    "2020-24": "https://kaoyan.eol.cn/shiti/zhuanyeke/201912/t20191223_1700566.shtml",
    "2023-134": "https://m.juyingonline.com/upload/202212/26/202212261549093580.pdf#page=25",
    "2025-83": "https://www.aipta.com/article/10307.html",
    "2025-90": "https://www.shuobo77.com/htgl/uploads/691d2c8ca7de2.pdf#page=13",
    "2026-131": "https://download.chinakaoyan.com/wwwfile/2025/20251222162266.pdf#page=25",
    "2017-150": "https://officialxuefucom.oss-cn-beijing.aliyuncs.com/u/cms/beijing/202008/17133333iutn.pdf#page=39",
    "2021-122": "https://www.hqqt.com/kaoyan-kaoshi/news/16093823082845.html",
    "2016-156": "https://kaoyan.eol.cn/fu_xi/zhuan_ye_ke/201512/t20151227_1352044_15.shtml",
    "2018-81": "https://info.medkaoyan.net/archives/3897/17",
    "1997-22": "https://kaoyan.eol.cn/shiti/zhuanyeke/201606/t20160601_1405238_2.shtml",
    "2009-97": "https://info.medkaoyan.net/archives/6747/97",
    "2019-27": "https://info.medkaoyan.net/archives/3894/6",
    "2007-117": "https://www.htkaoyan.com/nd.jsp?id=30208",
    "2016-138": "https://file.xdf.cn/uploads/151228/865_1512281629047ZdTeKprpUR2iAJV.pdf#page=7",
    "2009-137": "https://www.chinakaoyan.com/info/article/id/9984.shtml",
}
GROUPS = {
    "标点和单位": "1994-5 1994-57 1994-87 1994-158 1995-9 1995-19 1995-49 1995-139 1995-142 1996-18 1996-111 1996-112 1997-3 1997-29 1997-100 1998-77 1998-78 1998-126 1998-130 1998-146 2000-80 2004-62 2004-80 2004-92 2005-11 2005-17 2005-127 2005-128 2006-50 2006-53 2007-71 2007-135 2007-163-clinical 2008-63 2009-37 2009-100 2010-29 2010-154 2012-63 2012-97 2013-128 2013-140 2014-132 2015-132 2016-3 2016-84 2016-127 2016-128 2016-149 2016-150 2016-162 2017-157 2018-4 2018-159 2018-165 2019-21 2019-36 2019-66 2020-61 2021-155 2022-1 2023-119 2023-123 2025-83 2025-122 2026-119",
    "疑似识别或录入差异": "1994-28 1994-40 1994-126 1997-22 1997-124 1998-20 1998-35 1998-60 1998-83 1998-155 1999-157 2000-36 2000-55 2000-81 2000-91 2000-99 2001-62 2001-97 2001-139 2002-81 2003-44 2003-75 2004-22 2004-53 2004-110 2005-92 2006-82 2007-11 2007-58 2007-66 2007-129 2007-147 2007-151-basic 2007-159-clinical 2007-165-basic 2008-125 2008-129 2008-147 2009-15 2009-97 2010-2 2010-21 2010-41 2010-62 2010-160 2011-64 2011-110 2011-124 2011-145 2011-156 2012-128 2012-133 2012-138 2012-175 2013-10 2013-98 2014-52 2014-180 2015-131 2016-14 2016-92 2016-121 2016-122 2016-156 2016-179 2017-123 2017-147 2017-148 2018-81 2018-135 2018-149 2019-4 2019-7 2019-9 2019-10 2019-22 2019-27 2019-28 2019-34 2019-41 2019-49 2019-63 2019-67 2019-68 2019-71 2019-84 2019-103 2019-113 2019-114 2019-117 2019-121 2019-134 2019-136 2019-145 2019-152 2019-153 2019-156 2019-159 2019-163 2020-24 2020-54 2021-122 2022-82 2023-118 2023-121 2023-122 2023-134 2025-53 2025-70 2025-77 2026-126",
}
CHANGES = {
    "2007-117": (0, "三角烧瓶样溃疡", "倒三角烧瓶样溃疡"),
    "2007-118": (0, "三角烧瓶样溃疡", "倒三角烧瓶样溃疡"),
    "2009-137": (2, "局限型肺结核", "局灶型肺结核"),
    "2009-138": (2, "局限型肺结核", "局灶型肺结核"),
    "2014-87": (3, "遗漏术中坏死肠袢", "遗漏腹中坏死肠袢"),
    "2016-137": (0, "纤维性炎症", "纤维素性炎症"),
    "2016-138": (0, "纤维性炎症", "纤维素性炎症"),
    "2016-152": (2, "凝血酶因子Ⅻa", "凝血因子Ⅻa"),
    "2017-101": (2, "腹部物诊检查", "腹部触诊检查"),
    "2017-150": (2, "硅肺结节", "硅肺结核"),
    "2019-148": (3, "浆细胞中的Rusell小体", "浆细胞中的Russell小体"),
    "2025-92": (3, "双手、腕关节X线片", "双手指、腕关节X线"),
}
SPECIAL = {
    "1995-19": "年度卷以升为单位，分层版写作 L。",
    "1995-71": "两版分别写商品名和通用名，保留分层版通用名。",
    "1998-20": "年度文字缺少配对碱基字母，保留分层版完整配对。",
    "1998-105": "分层版细化了干扰素类型，仍对应同一项。",
    "2006-82": "年度选项末尾不完整，配套解析明确提到 E 的分级，保留完整选项。",
    "2007-166-basic": "年度卷 D 的希腊字母与配套解析不符。保留分层版 δ，不将年度识别的 ζ 写入。",
    "2010-41": "年度版 B 识别成“肾小骨”，保留分层版“肾小管”。",
    "2010-160": "年度文字层缺少“补”字，分层版为“标志补救”。",
    "2016-26": "两版 D 都写内侧，题干要求选择错误项。",
    "2017-123": "公开资料有“染色体”和“染色质”两种写法，采用分层版术语。",
    "2017-147": "年度文字写“表面生长因子”，保留分层版“表皮生长因子”。",
    "2019-49": "年度文字层把选项末尾的 B 识别为 8，按分层版保留字母。",
    "2019-145": "原图 C 为 tRNA，年度文字层混入其他题的右侧选项。",
    "2020-24": "年度文字层漏写罗马数字，配套解析明确写 TFⅡD。",
    "2020-54": "年度文字层丢失下标，分层版与解析均标 B，保留 M₂。",
    "2021-116": "分层版“降低”对应年度版“减少”。",
    "2023-134": "跨列排版导致内支文字缺失，公开卷与分层版均有内支。",
    "2025-70": "回忆版与分层版的酶名首字不同，保留分层版，隐藏不一致解析。",
    "2025-83": "回忆版仅给出目标数值，分层版带比较符号。保留分层版，不据此作临床判断。",
    "2025-90": "两份资料的药名用字不同，保留分层版，隐藏不一致解析。",
    "2026-131": "年度回忆版和分层版对分级的命名不同，保留分层版完整共用选项。",
}


def review_diff(uid, r, revisions, suppress):
    code = uid[4:]
    q = r["word"]
    key = answer(q)
    assert r["check"]["mark"] == key, uid
    r["diffReview"] = True
    if code in SUPPORT:
        r.setdefault("urls", []).append(SUPPORT[code])
    if code in CHANGES:
        idx, was, now = CHANGES[code]
        choices = q["choices"][:]
        assert choices[idx] == was, uid
        choices[idx] = now
        note = f"{'ABCDE'[idx]} 项由“{was}”校为“{now}”，判分仍为 {key}。"
        amend(uid, r, revisions, suppress, {"choices": choices}, note, "复核选项修正")
        r.update(category="复核选项修正", note=note)
        return
    label = next(
        (name for name, codes in GROUPS.items() if code in codes.split()), "不同表述"
    )
    if code in SPECIAL:
        label = "逐题说明"
    selected = "、".join("ABCDE"[i] + " " + q["choices"][i] for i in q["correct"])
    note = SPECIAL.get(code, "已对照年度选项，保留分层版。")
    r.update(category=label, note=f"{note} 本题采用 {selected}。")
    if code in ("2007-166-basic", "2025-70", "2025-83", "2025-90", "2026-131"):
        r["hidden"] = True
        suppress.add(uid)
        revisions.setdefault(uid, {}).update(
            guide="", reason="按本题选项判分，两版表述存在差异。"
        )


def verify(rows, revisions, suppress, hold):
    queue = [uid for uid, r in rows.items() if r["category"] == "仅答案字母相符"]
    assert len(queue) == 311
    for uid in queue:
        review_diff(uid, rows[uid], revisions, suppress)
    for code in ("2007-117", "2009-137"):
        uid = "306-" + code
        review_diff(uid, rows[uid], revisions, suppress)
        rows[uid]["diffReview"] = False
    for uid, r in rows.items():
        if int(uid[4:8]) < 1994:
            review_early(uid, r, revisions, suppress, hold)
    assert sum("early" in r for r in rows.values()) == 924
    assert sum(bool(r.get("diffReview")) for r in rows.values()) == 311
    assert all(
        r["early"]["annual"] and r["urls"] for r in rows.values() if "early" in r
    )
    assert (
        len(
            {
                (uid[4:8], r["early"]["number"])
                for uid, r in rows.items()
                if "early" in r
            }
        )
        == 924
    )
    print("Current review", Counter(rows[k]["category"] for k in queue))
    print(
        "Archived papers", Counter(r["category"] for r in rows.values() if "early" in r)
    )
