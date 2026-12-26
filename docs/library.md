# 网页教材知识库与 AI 答疑

[返回项目首页](../README.md) · [先启动网页版](web.md) · [开发与测试](development.md)

想查原文，先导入一份文字型 PDF 即可。想用口语提问，再安装本地语义模型。需要模型组织讲解时，最后配置回答接口。以下步骤都在项目根目录执行。

## 本地建库

1. 准备一个专门的目录，例如 `D:\教材`，把希望检索的 PDF 直接放在这一层。文件名会作为书名显示。请使用自己有权使用的材料。
2. 在 PDF 阅读器中试着选中并复制一段正文。只有图像的扫描件需要先做 OCR，保存为带文字层的 PDF。网页「AI 导题」的 OCR 用于导入试题。
3. 完成[网页版安装](web.md)后，打开 PowerShell，进入含 `package.json` 的项目目录。下面的命令会选择启动脚本使用的 Python 环境。每次新开终端运行后续命令前，先执行设置 `$py` 的这一行。

```powershell
$py = if (Test-Path .\.local\web\venv\Scripts\python.exe) { '.\.local\web\venv\Scripts\python.exe' } else { 'python' }
& $py -X utf8 -m backend.library "D:\教材"
```

macOS 和 Linux 用户先激活虚拟环境，执行 `python -m backend.library "/path/to/books"`。下文命令中的 `& $py` 换成 `python`。

4. 终端会逐本显示页数及空白或图像页数，最后输出段落数与词项数。启动网页版，或在已运行的页面中重新打开「首页 → 教材知识库」。检查书名、页数和段落总数。
5. 输入至少两个字，例如“心动周期”，点「检索」。展开一条结果，查看章节、摘录和「打开原文第 … 页」。跳转采用 PDF 的物理页码，印刷页码可能因封面和目录不同。

<img src="screenshots/library.png" width="560" alt="教材知识库按心动周期检索，返回书名、PDF 页码和本地检索方式">

**更新资料时请把要保留的教材一起放入输入目录。** 每次建库成功后会用新索引替换旧索引，内容完全相同的文件只索引一次。旧 PDF 副本和向量文件可能仍占用磁盘空间。教材库由这台电脑同一服务上的已登录账号共用，作答进度和对话按账号保存。

## 本机语义检索

基础检索已经可用。下面的增强步骤需要约 1.1 GiB 的模型文件，以及存放 PDF 副本、索引和临时文件的空间。ONNX Runtime 使用 CPU 推理，可在集成显卡电脑上运行。

### 1. 安装可选依赖

使用与后端相同的 Python 环境。下面列出本项目用于本地验证的版本。

```powershell
& $py -m pip install numpy==2.5.4 onnxruntime==1.32.0 tokenizers==0.23.3
& $py -c "import numpy, onnxruntime, tokenizers; print(onnxruntime.get_available_providers())"
```

输出应包含 `CPUExecutionProvider`。实测环境使用 64 位 Python 3.14。若所用 Python 版本没有对应安装包，可在兼容环境中执行 `& $py -m pip install numpy onnxruntime tokenizers`，再运行上面的导入检查。

### 2. 下载和放置模型

下表链接指向与代码校验值匹配的固定版本。每个模型下载两个文件。将权重 `model_int8.onnx` 重命名为 `model.onnx`，分词器保留 `tokenizer.json` 文件名。两个模型有各自的分词器。

| 用途 | 权重 | 分词器 |
|---|---|---|
| [BGE-M3 语义向量](https://huggingface.co/Xenova/bge-m3) | [下载 INT8 权重](https://huggingface.co/Xenova/bge-m3/resolve/4de13258303883538bd53b696b452bf8099f0858/onnx/model_int8.onnx) | [下载分词器](https://huggingface.co/Xenova/bge-m3/resolve/4de13258303883538bd53b696b452bf8099f0858/tokenizer.json) |
| [BGE Reranker v2 M3 重排](https://huggingface.co/onnx-community/bge-reranker-v2-m3-onnx) | [下载 INT8 权重](https://huggingface.co/onnx-community/bge-reranker-v2-m3-onnx/resolve/6f5ff65298512715a1e669753bc754d2bc8f367b/onnx/model_int8.onnx) | [下载分词器](https://huggingface.co/onnx-community/bge-reranker-v2-m3-onnx/resolve/6f5ff65298512715a1e669753bc754d2bc8f367b/tokenizer.json) |

```text
.local/
├── models/
│   ├── BGE-M3-embedding-ONNX-int8/
│   │   ├── model.onnx
│   │   └── tokenizer.json
│   └── BGE-reranker-v2-m3-ONNX-int8/
│       ├── model.onnx
│       └── tokenizer.json
└── web/
    └── library/
        ├── index.sqlite3
        ├── <文件摘要>.pdf
        └── bge-m3/
            └── <索引摘要>.npy
```

`models/` 下的四个文件由使用者放置。`web/library/` 的内容由建库命令生成。加载模型前程序会核对 SHA-256，具体值见 [backend/dense.py](../backend/dense.py)。

### 3. 生成并检查向量

先完成 PDF 建库，确认上一步文件放置正确，再运行以下命令。

```powershell
& $py -X utf8 -u -m backend.dense
```

进度行显示已处理段落数、总段落数和每秒处理数量。首次生成可能需要较长时间。请保持终端开启，同一份索引一次运行一个构建进程。意外中断后执行同一命令可从最近的检查点继续。重新导入 PDF 后也需要运行该命令，程序根据全文索引的摘要查找匹配的向量文件。

重启后端，在「教材知识库」选择「自动检索」，查看结果上方的实际检索方式。

| 显示内容 | 含义 |
|---|---|
| BM25 + TF-IDF | 本机关键词和稀疏向量检索，生成稠密向量期间仍然可用 |
| BM25 + BGE-M3 | 本机关键词和语义向量两路检索已启用 |
| BGE 本地重排 | 重排模型已对候选重新打分，可以与上面任一路径组合 |

### 检索流程

```mermaid
flowchart TB
  PDF["用户提供的 PDF"] --> TXT["PDF.js 逐页提取与切分"]
  TXT --> FTS[("SQLite FTS5")]
  TXT --> VEC[("BGE-M3 · 1024 维向量")]
  Q["问题或当前题目"] --> K["BM25 · 最多 30 条"]
  Q --> V["余弦相似度 · 最多 30 条"]
  FTS --> K
  VEC --> V
  K --> F["RRF 排名融合"]
  V --> F
  F --> R["BGE 重排 · 最多 8 条"]
  R --> P["按页去重 · 最多 5 条"]
  P --> L["展开原文与 PDF 页码"]
  P -.->|"启用模型并查教材"| A["生成讲解与引用"]
  classDef core fill:#145e50,stroke:#145e50,color:#fff
  classDef store fill:#e4f3ec,stroke:#488775,color:#153c34
  classDef app fill:#f1f6f4,stroke:#8daea2,color:#153c34
  classDef external fill:#fff3dc,stroke:#bf9044,color:#684621
  class Q,F,R core
  class FTS,VEC store
  class PDF,TXT,K,V,P,L app
  class A external
```

- **分段**。每段最多 560 个字符，优先在句末切分，同一页的相邻段落重叠 65 个字符。每段保留书籍标识、章节和 PDF 页码。
- **召回**。BGE-M3 为每段生成 1,024 维归一化向量。查询时用 NumPy 对本地向量逐一计算相似度。BM25 更适合精确术语，语义向量补充不同措辞的相关段落。
- **排序**。两路结果按排名倒数累加。启用两套模型时，候选优先取融合前 5 条和语义前 3 条，重复项按融合顺序补足。重排前 8 条后再按文件和页码去重。未启用重排模型时默认返回最多 4 条。
- **本机示例**。在 Core Ultra 5 125H、32 GB 内存的电脑上，6 本教材共 3,703 页，得到 11,466 个段落。CPU 生成向量平均约 4 段/秒。本次连续三次查询耗时约 7.6、2.1、2.1 秒，首次包含模型加载。这些是该设备上的检索耗时，生成讲解另计。

## 答疑与模型接口

在首页、刷题、错题、收藏或我的页面点右下角「问拾题」。在答题页可切换「本题答疑」与「自由提问」。前者围绕当前题干、选项与考点，后者用于医学考研题目和教材知识。程序在请求前按本地规则判断范围，并在模型指令里限制话题。若正常提问被拦截，可以补充具体题干或医学术语。

| 操作 | 处理方式 |
|---|---|
| 点击「找相似题」 | 按题干与章节信息在本机真题库检索 |
| 在自由提问中勾选「查教材」，暂不接入模型 | 本机查找段落，可以展开并跳转 PDF |
| 接入模型，关闭「查教材」 | 模型结合问题和最近对话回答，本轮不发起新的教材检索 |
| 接入模型并勾选「查教材」 | 把检索到的教材段落随本轮问题交给模型，按引用编号核对出处 |

答前提示需要接入模型，答后可以查看题库已有解析。「本题答疑」在提交答案后开放查教材。「查教材」默认关闭，关闭窗口或切换对话模式后会重置。已保存的对话和引用仍可在对应模式下查看。

### 如何接入回答模型

1. 打开「我的 → 接入 API」，也可以点答疑窗口顶部的「接入 API」。
2. 填入服务商提供的 HTTPS 接口地址、可用的模型名称和 API Key。地址应兼容 OpenAI Chat Completions，例如 `https://api.example.com/v1` 是格式示例，使用时换成实际地址。浏览器需要服务商允许跨域请求。
3. 点「测试连接」，确认成功后点「启用」。测试也会向服务商发出请求，可能产生费用。网页版只在当前页面内存中保存密钥，刷新后需重新配置。
4. 先用“心动周期有哪些阶段？”试问，再勾选「查教材」提问，对照引用编号和原文。接口会收到问题与最近最多三轮对话。本题答疑会附带题干、选项、作答情况等，查教材时还会包含检索到的段落。请按资料使用权限选择是否发送。

「教材检索」结果下的「使用模型重新排列」是另一个可选操作，会将检索问题和候选段落发往所配置的外部接口。需支持 `/embeddings` 或 `/rerank`。可只填一个模型，两者都填时先计算向量相似度，再按重排接口返回的顺序展示。

## AI 评估

<img src="screenshots/evaluation.png" width="520" alt="在 AI 评估中选择直接作答和混合检索，6 道题对应 12 次调用">

进入「教材知识库 → AI 评估」，选择策略和题量。默认直接作答与混合检索各跑一次，选 6 道题会发出 12 次模型请求。界面会在开始前显示调用数。新评估会替换当前表格。

- 题量可选 1、6、30、60、300 道。按六科轮流抽取文字题，各策略共用同一批题。程序在本机比对参考答案，多选题要求选项集合完全一致。
- 当前对比项包括直接作答、BM25、TF-IDF、两者混合及混合后的规则重排。这里的「混合重排」使用本地规则，BGE 模型用于日常的「自动检索」。
- 可查看正确数、P95 耗时、服务商返回的 Token 数和引用编号有效数。编号有效只表示引用落在候选范围内。展开原文后，可以人工标注「原文支持」「依据不足」或「与原文冲突」。
- 离开首页前点击「导出结果 JSON」。导出内容包含试题、回答和相关教材摘录，请保存在本机。

### 开发者验证

`python -m backend.evaluate_library` 可离线对比上述四种检索策略。脚本按教材文件名与学科匹配，从有对应教材的学科各取最多 20 题，统计第一条和前三条的学科命中情况。它衡量的是检索到的教材是否属于目标学科，具体论据还要人工核对。

下面的集成测试假设已构建网页、安装 Edge，并且测试教材中有名为《生理学》的资料，能通过“心动周期”检索到。测试使用临时学习数据库和模拟回答接口，检索仍调用本机索引。若只测试基础检索，省略设置 `SHITI_TEST_BGE` 的一行。请在单独的 PowerShell 窗口运行。

```powershell
if (Test-Path .\.local\web\venv\Scripts\python.exe) {
    $env:Path = (Resolve-Path .\.local\web\venv\Scripts).Path + ';' + $env:Path
}
$env:SHITI_LIBRARY = (Resolve-Path .local/web/library).Path
$env:TEST_BROWSER = 'msedge'
$env:SHITI_TEST_BGE = '1'
node backend/test-web.mjs
```

## 故障排查

| 现象 | 检查方式 |
|---|---|
| 目录内没有 PDF | 输入目录需直接含 PDF。检查实际路径、扩展名和引号 |
| 提示无可提取文字 | 先用 OCR 给扫描件添加文字层，或换用可复制正文的 PDF |
| 找不到 `node` 或 `pdfjs-dist` | 核对 Node.js 版本，在项目根目录运行 `npm.cmd ci` |
| 提示模型校验失败 | 分开核对两个文件夹的权重与分词器，检查下载是否完整，使用上面的固定版本 |
| 自动检索仍显示 TF-IDF | 检查启动后端和建库是否使用相同 Python，确认当前教材的向量构建已完成，再重启后端 |
| 点击 PDF 页码后跳转不准 | 检查浏览器是否启用内置 PDF 阅读器，再核对 PDF 页码与印刷页码的差异 |
| 返回 401 或 429 | 本机登录失效时重新登录。模型接口返回 401 时核对密钥和接口地址，429 时检查服务商限流或额度 |
