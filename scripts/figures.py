"""Extract embedded figures intact, using the source page or an explicit Word relationship."""
from pathlib import Path
import xml.etree.ElementTree as ET
import sys
import zipfile
import pypdfium2 as pdf

OUT=Path(__file__).resolve().parents[1]/'src/local/figures'


def build(base):
    OUT.mkdir(parents=True, exist_ok=True)
    for year, number, ids in [(2010,7,[96])]:
        path=next(p for p in base.rglob(f'{year}*pdf') if '原卷' in str(p.parent))
        with pdf.PdfDocument(path) as doc:
            page=doc[number-1]
            images=sorted(page.get_objects(filter=[3]),key=lambda o:-o.get_bounds()[3])
            assert len(images)==len(ids)
            for n,img in zip(ids,images):
                assert img.get_filters()==['DCTDecode']
                data=bytes(img.get_data(decode_simple=False))
                assert data.startswith(b'\xff\xd8')
                (OUT/f'306-{year}-{n}.jpg').write_bytes(data)
            page.close()
    # These Word originals retain clearer print than the corresponding scanned pages.
    for year,n,filename in [(2013,93,'二尖瓣狭窄诊断'),(2018,128,'心房扑动心电图特征'),
                            (2018,129,'房室结折返性心动过速心电图特征')]:
        path=next((base/'YKB分层真题').rglob(filename+'.docx'))
        with zipfile.ZipFile(path) as doc:
            root=ET.fromstring(doc.read('word/document.xml'))
            for p in root.findall('.//{*}p'):
                text=''.join(t.text or '' for t in p.findall('.//{*}t'))
                if f'{year}N{n}' in text:break
            else:raise ValueError(filename)
            data=doc.read('word/media/image1.png')
            assert data.startswith(b'\x89PNG')
            (OUT/f'306-{year}-{n}.png').write_bytes(data)
    # 2026 年第 42 题的年度版只有文字回忆，使用分层资料内该题的嵌入图片。
    path=next((base/'YKB分层真题').rglob('房室结折返性心动过速心电图特征.docx'))
    with zipfile.ZipFile(path) as doc:
        rel={r.get('Id'):r.get('Target') for r in ET.fromstring(doc.read('word/_rels/document.xml.rels'))}
        current=False
        for p in ET.fromstring(doc.read('word/document.xml')).findall('.//{*}p'):
            text=''.join(t.text or '' for t in p.findall('.//{*}t'))
            if '2026N42A' in text:current=True
            if '参考答案与解析' in text:break
            if current:
                for el in p.findall('.//{*}blip'):
                    ref=el.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed')
                    data=doc.read('word/'+rel[ref])
                    assert data.startswith(b'\xff\xd8')
                    (OUT/'306-2026-42.jpg').write_bytes(data)
                    return
    raise ValueError('未找到 2026 年第 42 题原图')


if __name__=='__main__':
    build(Path(sys.argv[1]))
