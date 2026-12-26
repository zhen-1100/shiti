# 源码与开发

拾题共用 Vue 3 前端，安卓端通过 Capacitor 打包，本地网页版由 FastAPI 提供接口和静态文件。

## 本地网页版

新环境请先阅读[安装、更新和数据迁移](web.md)。教材 PDF 导入、可选 ONNX 模型、向量构建与评估见[网页教材知识库](library.md)。

Windows 安装 Python 3.11+ 和 Node.js 24 后，双击 `启动拾题网页版.bat`。首次安装依赖需要联网。浏览器会打开 http://127.0.0.1:8000/ ，使用时保持启动窗口开启，按 Ctrl+C 停止。服务只监听本机。

首次启动会导入 39 套试卷和考点索引。数据库位于 `.local/web/shiti.sqlite3`，更新题库文件后重启服务会刷新内置题库。前端登录后通过 API 加载题库，答题、收藏、学习进度按账号保存。在同一台电脑上更换浏览器后，用同一账号登录即可续答。

从旧版迁移时，在原应用的「我的 → 设置 → 本机备份」导出 JSON，再到本地网页版注册账号并恢复备份。恢复会覆盖该账号的学习记录。对话和密钥不随备份迁移。

手动安装、构建和启动可在项目根目录执行以下命令。更新前端源码后重新执行 `npm run build:web`，输出位于 `.local/web/dist`。

```sh
python -m pip install -r backend/requirements.txt
npm ci
npm run build:web
npm run start:web
```

本机接口文档见 http://127.0.0.1:8000/docs 。构建后可运行 `node backend/test-web.mjs`，通过 Playwright 和临时数据库测试跨会话续答、账号隔离与备份恢复。

## 运行离线版前端预览

需要 [Node.js](https://nodejs.org/) 24 和 npm。在仓库根目录运行：

```sh
npm ci
npm run dev
```

打开终端显示的本地地址，注册一个本机账号，进入「刷题」即可看到 39 套历年真题并开始练习。生产构建用 `npm run build`，输出在 `dist/`。

**注册后可以这样试：** 点首页的「立即开始」，故意答错第一题并收藏，再打开错题本把它做对，回到首页后待复习数量会减少、收藏仍在、正确率会保留两次作答的数据。

> 安卓安装包请到本仓库的 [Releases](https://github.com/zhen-1100/shiti/releases/latest) 下载。

## 跑测试

```sh
npm test
npx playwright install chromium
npm run test:e2e
```

- `npm test`：39 条单元测试，覆盖认证、判分、计分、题库格式、主题等。
- `npm run test:e2e`：45 条 Playwright 测试，覆盖注册登录、练习/模考、答题卡配色、300 分总分、导题、备份、更新、夜间模式等。仓库已自带年度题库，依赖真题的用例会直接运行；完整性测试需要保留 `src/local/`。
- Windows 已安装 Edge 时，可在 PowerShell 里设置 `$env:TEST_BROWSER="msedge"`，跳过安装 Chromium。

## 打安卓安装包

准备 JDK 21、Android SDK Platform 36、Build Tools 36.0.0，并设置 `JAVA_HOME` 和 `ANDROID_HOME`。首次构建需要联网下载 Gradle 依赖。

```powershell
npm run android:sync
Set-Location android
.\gradlew.bat :app:assembleDebug
```

生成文件：`android/app/build/outputs/apk/debug/app-debug.apk`。每次修改前端代码后都需要重新同步和构建；调试包只用于测试。

正式发布包与签名见下方「安卓构建、签名与发布」。

---

## 仓库里有什么

| 路径 | 内容 |
|---|---|
| [`src/views/`](../src/views/) | 首页、题库、成绩报告、登录、我的 |
| [`src/components/`](../src/components/) | 答题页、答题卡、导题、备份、更新、AI 答疑等组件 |
| [`src/quiz.ts`](../src/quiz.ts) | 题型、判分规则、题型标签 |
| [`src/study.ts`](../src/study.ts) | 学习统计、错题本、学习报告、300 分制计分 |
| [`src/usePractice.ts`](../src/usePractice.ts) | 一次练习/模考的完整流程与断点续答 |
| [`backend/app.py`](../backend/app.py) | 账号会话、题库、判分、学习记录与备份接口 |
| [`backend/database.py`](../backend/database.py) | SQLite 事务、按版本导入试卷与考点 |
| [`src/learning.ts`](../src/learning.ts) | 选择网页 API 或离线存储 |
| [`src/storage.ts`](../src/storage.ts) | IndexedDB 本机存储（按账号分库） |
| [`src/tutor.ts`](../src/tutor.ts) · [`src/tutor/`](../src/tutor/) | AI 答疑路由、题库检索与 Markdown 渲染 |
| [`src/importBank.ts`](../src/importBank.ts) · [`src/documents.ts`](../src/documents.ts) · [`src/ocr.ts`](../src/ocr.ts) | 自定义导题、文档解析与 OCR |
| [`src/update.ts`](../src/update.ts) | 应用内更新检查与校验 |
| [`src/local/`](../src/local/) | 39 套 6,416 道真题题库（`1994-2026.json.gz`）、考点索引 `topics.json.gz`、5 张题图 `figures/` |
| [`android/`](../android/) | Capacitor 安卓工程与原生插件（AppUpdate、ApiVault、AnswerStream 等） |
| [`e2e/`](../e2e/) · [`tests/`](../tests/) | 端到端测试与单元测试 |
| [`scripts/`](../scripts/) | 题库整理、APK 校验、签名与发布脚本 |
| [`backend/library.py`](../backend/library.py) · [`backend/pages.mjs`](../backend/pages.mjs) | 逐页提取 PDF、分段、构建全文和 TF-IDF 索引 |
| [`backend/dense.py`](../backend/dense.py) · [`backend/search.py`](../backend/search.py) | 本机向量构建、融合检索、重排和原文访问 |
| [`src/evaluation.ts`](../src/evaluation.ts) | 同题多策略对比、选项判分和引用检查 |
| [`docs/`](./) | 入门文档与截图 |

### 从哪里开始读代码

- [第一课：答题、判分与错题本](01-practice.md)
- [第二课：页面布局和 VS Code 入门](02-layout.md)
- 题目与判分规则：[`src/quiz.ts`](../src/quiz.ts)
- 练习流程：[`src/usePractice.ts`](../src/usePractice.ts)
- 本机存储：[`src/storage.ts`](../src/storage.ts)
- 界面入口：[`src/App.vue`](../src/App.vue)

---

## 技术组成

| 模块 | 实现 |
|---|---|
| 界面与设备 | Vue 3、TypeScript、Vite 7、Capacitor 8、Android Java |
| 离线学习 | IndexedDB 按账号存储、PBKDF2-SHA256 密码哈希、WebCrypto |
| 资料导入 | PDF.js、fflate、Tesseract.js（中英文 OCR）、Zod 校验 |
| 智能问答 | LangGraph.js 意图路由、题库检索、SSE 流式输出、引用检查 |
| 测试与集成 | node:test 单元测试、Playwright 端到端测试、GitHub Actions |

```mermaid
flowchart TD
    A[Vue 3 · 浏览器与 Android] --> B[年度与章节索引]
    A --> C[自定义题库]
    C --> D[DOCX · PDF.js · 本机 OCR]
    D --> E[格式校验与逐题预览]
    E --> S[学习记录与自定义题库]
    B --> G[答题与背题]
    C --> G
    G --> S
    S -->|安卓| F[(IndexedDB)]
    S -->|本地网页| N[FastAPI] --> O[(SQLite)]
    O --> M[复习计划与本机备份]
    G --> H[LangGraph.js 意图路由]
    H --> I[真题关键词与章节向量检索]
    H -->|网页查教材| N
    N --> R[全文和向量检索]
    R --> P[本机段落与 PDF 页码]
    P -->|用户启用模型| K
    I --> J[离线提示和相似题]
    I --> K[可选模型接口]
    K --> L[引用题号及答案冲突检查]
    F --> M
```

---

## 题库与年度资料

整理后的年度题库随源码提供，放在 [`src/local/`](../src/local/)：

- [`1994-2026.json.gz`](../src/local/1994-2026.json.gz)：gzip 压缩的 39 套、6,416 道真题（约 2.1 MB，解压后约 6.9 MB JSON），每套包含 `id`、`name`、`topic` 和 `questions`；每题包含题干、选项、正确选项、解析、提示、题型和考点链接。
- [`topics.json.gz`](../src/local/topics.json.gz)：考点索引（约 20 KB），按学科和章节组织题目编号。
- [`figures/`](../src/local/figures/)：5 张题图（心电图、影像等），已压缩到手机屏宽。

**只想拿题库数据？** 下载 [`src/local/1994-2026.json.gz`](https://github.com/zhen-1100/shiti/raw/refs/heads/main/src/local/1994-2026.json.gz) 后解压即可（`gzip -d 1994-2026.json.gz`，Windows 可用 7-Zip），得到 `1994-2026.json`，格式见上。

`public/papers/` 里的原卷 PDF、`dist/`、APK 都被 `.gitignore` 忽略，不随仓库提供。本机有原卷资料时，可在安装 pypdfium2、numpy、Pillow 的 Python 环境中运行以下脚本重新生成题库与索引：

```powershell
python scripts/annual.py "真题目录"
python scripts/chapters.py "真题目录"
python scripts/figures.py "真题目录"
python scripts/audit.py "真题目录"
python scripts/report.py
```

- 复核脚本还需要私有的 `.local/audit` 离线资料；未配备这些文件时不能重新生成复核决策。
- 题目身份由「306 + 年份 + 原题号」确定；遇到同年重复编号先核对版本，2007 年基础类和临床类分别追加分卷标识。
- 考点索引 `src/local/topics.json.gz` 可选，每项包含 `subject`、`name` 和 `ids`，分别表示学科、章节、按练习顺序排列的题目编号。
- 年度题库覆盖 1988–2026 年共 39 套、6,416 题：2017–2026 每年 165 题（A 115 / B 20 / X 30），2008–2016 每年 180 题，更早年份题量不等。
- 300 分制计分规则：1–40 题与 116–135 题每题 1.5 分，41–115 题与 136–165 题每题 2 分，全卷 165 题满分 300 分；答错与未答不计分。只有从「刷题 → 历年真题」年份入口进入的 2017 年及以后整卷才显示总分。

---

## AI 答疑与密钥

- 「我的 → 接入 API」支持 OpenAI 兼容的 Chat Completions 接口；离线时可查看已有题库资料、查找相似题和刷题，网页建库后还可检索教材。
- 安卓端用 Android Keystore 管理每个账号的加密密钥，使用 AES-GCM 加密 API 配置；网页版只在页面内存中使用密钥，刷新或退出后清除。
- 联网提问会发送问题与最近最多三轮对话。本题答疑另带题目与用户选项，勾选查教材时会发送相关教材段落。
- LangGraph.js 在设备上完成意图路由，从本机题库按词片段及章节共现向量的余弦相似度检索真题，再进入离线展示或模型讲解。相关题是检索结果，不能视为对模型回答的独立验证。
- 答前泄底只遮盖答案短语，未核对题号在文末附提示，答案与判分冲突时才拦截整段回答。模型输出仅作备考参考。

---

## 安卓构建、签名与发布

在 Windows 上准备 JDK 21、Android SDK Platform 36、Build Tools 36.0.0，并设置 `JAVA_HOME` 与 `ANDROID_HOME`。

```powershell
# 调试包
npm run android:sync
Set-Location android
.\gradlew.bat :app:assembleDebug

# 正式包
.\gradlew.bat :app:assembleRelease
Set-Location ..
.\scripts\sign-android.ps1
```

- `scripts/sign-android.ps1` 使用当前 Windows 账户保护签名口令，签名文件保存在 `%LOCALAPPDATA%\Shiti\Signing`，**不会提交到仓库**。签名文件及其口令需要另外安全保管，迁机前应在原 Windows 账户下完成密钥备份。
- 升级必须使用同一签名；正式包不能直接覆盖调试包。
- 发布包与更新日志通过本仓库的 [Releases](https://github.com/zhen-1100/shiti/releases) 分发，应用内更新检查也指向本仓库。`scripts/publish-update.py` 负责上传 APK 与更新日志。
- 分支项目请替换应用 ID、更新仓库地址、签名和发布账号，或移除内置更新入口；上游安装包不能为分支项目提供更新。

---

## 相似真题检索评估

本机评估将最新年份整卷留作测试，使用往年题构建检索索引，并隐藏查询题的考点标签。仅统计至少有一个相同完整考点标签出现在往年题中的查询。2026 年共 165 题，其中 163 题满足条件。以 6,251 道往年题为检索库，首条结果命中 99 题（60.7%），前三条至少一条命中 117 题（71.8%）。此处只衡量完整考点标签重合，不能据此推断模型讲解正确率。可在开发服务器运行时执行 `node scripts/eval-retrieval.mjs` 复核。

## 验证范围

- 浏览器测试使用模拟接口覆盖多轮问答与流式传输；OCR 回归样本为合成印刷题。两者均不代表真实模型的回答质量或任意来源试卷的识别率。
- Android 原生文件选择、相机、流式联网和系统返回键仍需真机验证。
- 自动比对不能替代专业复核；题库为整理后的回忆版真题，可能与原卷存在差异，仅供备考练习。

---

## 开发常见问题

- **clone 后就有完整题库吗？** 有。`src/local/` 已包含 39 套 6,416 题（`.json.gz`，构建时自动解压）；单元测试使用 `tests/fixture.ts` 里截取的 4 道真题。
- **`npm run test:e2e` 报缺少浏览器？** 运行 `npx playwright install chromium`；Windows 已装 Edge 时设置 `TEST_BROWSER=msedge` 即可。
- **为什么有些测试被跳过？** 依赖 `src/local/` 年度题库的用例在缺少题库时会自动跳过；仓库已自带题库，正常不会跳过。
- **网页版能长期使用吗？** 可以双击 `启动拾题网页版.bat` 使用本机数据库；浏览器端调用模型接口需要服务商允许跨域。
- **安卓构建失败？** 检查 JDK 21、Android SDK Platform 36、Build Tools 36.0.0 以及 `JAVA_HOME`、`ANDROID_HOME`；首次构建需要联网下载 Gradle 依赖。
- **怎么参与开发？** 见 [CONTRIBUTING.md](../CONTRIBUTING.md)。
