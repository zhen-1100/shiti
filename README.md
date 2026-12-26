# 拾题 · 考研 306 西医综合（西综）离线刷题

**把 1988–2026 年考研 306 西医综合（西综）真题装进手机：离线刷题、错题重做、模考打分、答题卡和 AI 答疑，装上就能用。**

不需要注册云端账号，不配置任何东西也能刷题；学习记录只保存在你自己的手机里。An offline Kaoyan 306 (Western Medicine Comprehensive / Xi Yi Zong) quiz app for Android.

关键词：考研 306 · 西医综合 · 西综 · 考研刷题 · 西综刷题 · 306 真题 · 考研真题 · 医学考研 · 拾题 shiti · Kaoyan 306 · offline quiz

[下载最新版 APK](https://github.com/zhen-1100/shiti/releases/latest) · [下载真题库（JSON.gz）](https://github.com/zhen-1100/shiti/raw/refs/heads/main/src/local/1994-2026.json.gz) · [全部版本与更新日志](https://github.com/zhen-1100/shiti/releases) · [常见问题](#常见问题) · [源码与开发](#源码与开发)

只想下载真题？上方题库包含 1988–2026 年共 39 套、6,416 道回忆版真题及解析，无需安装 App。文件名沿用 `1994-2026.json.gz`，解压后得到 JSON。另可下载 [考点索引](https://raw.githubusercontent.com/zhen-1100/shiti/main/src/local/topics.json.gz) 和查看 [5 张题图](src/local/figures/)。

> **关于旧版项目**：早期原型 `kaoyan-306-medical-quiz`（2026 年 7 月）已停止维护，不再更新。**拾题（本仓库）是它的后续更新版本**：界面与交互重新设计，题库重新整理、校对，题型标签、年度分卷与解析更完整准确；完整题库已随本仓库与安装包提供。新用户请直接下载本仓库的最新版本。

<img src="docs/screenshots/home.png" alt="拾题首页" width="300">

---

## 新手先看：下载哪个？

打开 **[最新版本页面](https://github.com/zhen-1100/shiti/releases/latest)**，滑到页面底部的 **Assets**，按你的情况选一个文件：

| 你的情况 | 下载这个文件 | 说明 |
|---|---|---|
| **第一次安装（推荐）** | `shiti-<版本号>-release.apk` | 正式包，日常使用选它 |
| 以前装过 `debug.apk` | `shiti-<版本号>-debug.apk` | 调试包，功能和正式包一样，只是签名不同 |

> **不确定以前装的是哪个？** 打开 App 点「我的 → 检查更新」可以看当前版本；或者直接卸载旧版后安装 release 包（卸载会清除本机记录，请先备份）。
>
> 两个渠道的签名不同，**不能互相覆盖安装**。选一个一直用下去即可，不要换来换去。

### 安装步骤（第一次安装）

1. 用手机浏览器打开 [最新版本页面](https://github.com/zhen-1100/shiti/releases/latest)，下载 `shiti-<版本号>-release.apk`。
2. 下载完成后点击安装包；系统提示「允许安装未知应用」时，允许当前浏览器安装。
3. 安装完成后打开「拾题」，注册一个本机账号（账号名 2–32 位、密码 6–128 位，只保存在本机）。
4. 进入首页后点「刷题」，选择年份或考点开始练习。

- 系统要求：**Android 7.0 及以上**。
- 安装包约 30 MB，题库已内置，**首次打开不需要联网**。
- 不需要电脑，也不需要安装其他软件。

---

## 它能做什么

| 功能 | 能做什么 |
|---|---|
| **历年真题** | 1988–2026 共 39 套、6,416 道 306 西医综合真题；按年份进入整卷，或按考点顺序刷题 |
| **题型标签** | A型单选 / B型共用 / C型比较 / X型多选，答题页和题库页都显示 |
| **练习 / 模考** | 练习：确认后立即判分并看解析；模考：自由改选、不显示对错，交卷后统一判分 |
| **答题卡** | 一屏查看所有题号；正确绿底白字、错误红底白字、已选未交深色、未答浅色；点击题号跳转 |
| **300 分制总分** | 2017 年及以后的年份整卷，交卷后显示「正确率 + 总分/300分」；1–40、116–135 题每题 1.5 分，41–115、136–165 题每题 2 分 |
| **错题本与收藏** | 按六个学科筛选；错题做对后自动移出，也可以手动移除 |
| **学习报告** | 按学科和考点汇总薄弱点并生成复习练习；学习日历、连续打卡、每日推荐、考研倒计时 |
| **自定义导题** | 导入 DOCX、文字型 PDF、TXT 或粘贴文字；支持照片和扫描件 OCR；预览、查重、逐题编辑后入库 |
| **AI 答疑（可选）** | 答题页「问拾题」：离线提示 + 相似真题；接入自己的 OpenAI 兼容接口后可流式讲解。不配置也能用全部刷题功能 |
| **外观** | 6 套主题色 + 深色模式；纸页风格界面，支持横滑切题 |
| **数据备份** | 导出/恢复 JSON 备份，换手机或卸载前可留一份 |

### 界面截图

| 首页 | 刷题 · 历年真题 | 答题页 |
|---|---|---|
| <img src="docs/screenshots/home.png" width="220" alt="首页"> | <img src="docs/screenshots/years.png" width="220" alt="历年真题"> | <img src="docs/screenshots/practice.png" width="220" alt="答题页"> |
| **答题卡** | **成绩报告（含 300 分总分）** | |
| <img src="docs/screenshots/card.png" width="220" alt="答题卡"> | <img src="docs/screenshots/result.png" width="220" alt="成绩报告"> | |

> 截图来自 0.8 版安装包；仓库已包含同一套完整题库，clone 后界面与截图一致。

---

## 安装与更新

### 应用内更新

已安装的用户不需要电脑，可以直接在应用内更新：

- 每次启动应用时自动检查新版本
- 「我的 → 检查更新」可以随时手动检查
- 点「稍后再说」只在本次运行内不再自动弹出，下次启动仍会提醒
- 下载完成后会校验安装包的 SHA-256，确认无误后才安装

### 手动升级

下载与当前安装包**相同渠道**的新版本覆盖安装即可，无需卸载，数据不会丢失。

| 当前安装的版本 | 应下载的文件 |
|---|---|
| `release.apk`（正式包） | `shiti-<版本号>-release.apk` |
| `debug.apk`（调试包） | `shiti-<版本号>-debug.apk` |

两个渠道的签名不同，**不能互相覆盖**。跨渠道升级需要先卸载再安装，会丢失本机数据。

### 升级前建议备份

「我的 → 设置 → 本机备份」可以导出 JSON 备份，包含当前账号的练习记录、续答进度、学习时长、笔记、收藏和自定义题库。

- 备份文件是明文，请妥善保管
- 备份**不包含**对话记录、API 配置和密钥
- 清除应用数据或卸载应用会丢失本机记录

---

## 常见问题

**安装时提示「应用未安装」或「解析包错误」？**
通常是下载不完整，或旧版是另一个渠道（release / debug）的包。请重新下载 `release.apk`；如果旧版是 debug 包，先备份再卸载后安装。

**需要联网吗？**
刷题、判分、错题本、学习报告、OCR 导题都在本机运行，**完全离线可用**。只有「问拾题」的在线讲解需要联网，并且要自己填 API Key。

**AI 答疑怎么开启？**
「我的 → 接入 API」填入 OpenAI 兼容的接口地址、模型名和 Key 即可；不填也能用离线提示、相似题和全部刷题功能。Key 在安卓端加密保存。

**题库准不准？**
题库为整理后的回忆版真题，可能与原卷存在差异；个别题目解析从简（1988 年有 8 道标注为「略」）。遇到争议请以权威教材和原卷为准，自动比对不能替代专业复核。

**卸载或换手机会丢数据吗？**
会。学习记录只保存在本机，不提供云同步；换手机或卸载前请先导出 JSON 备份。

**为什么有两个 APK？**
`release` 是正式包，`debug` 是调试包，功能一样但签名不同。第一次安装选 `release.apk` 即可。

**支持 iPhone 或电脑吗？**
目前只提供 Android 安装包。源码可以在浏览器里运行，但需要自己用 Node.js 构建，见下方「源码与开发」。

**更新检查失败或下载很慢？**
检查更新需要能访问 GitHub；换一个网络环境再试，或者用电脑下载 APK 传到手机安装（注意保持同一渠道）。

---

## 已知限制

- 题库为整理后的回忆版真题，非官方原卷，可能与原卷存在差异，仅供备考练习。
- 无云同步、无多端同步，数据只保存在当前手机。
- 目前只提供 Android 安装包，iOS 未打包。
- AI 答疑的回答质量取决于所接入的模型服务；联网提问会把题目、你的选项和最近几轮对话发给该服务商。
- 真机安装、联网提问等场景的验证范围有限。

---

## 安全与隐私

- **本机账号**：密码经 PBKDF2-SHA256 加盐哈希后只保存在本机，不提供云同步。
- **数据存储**：按账号分库存放在本机 IndexedDB，卸载或清除应用数据会丢失。
- **AI 密钥**：安卓端用 Android Keystore 管理密钥并以 AES-GCM 加密保存；网页版只在页面内存中使用。不配置 API 就不会联网提问。
- **备份文件**：明文 JSON，请妥善保管。
- **应用更新**：安装包校验 SHA-256 后才安装。
- **权限**：仅使用「网络」（AI 答疑与检查更新）和「安装未知应用」（应用内更新）。
- 仓库包含 gzip 压缩后的题库数据（`src/local/*.json.gz`）和题图，不包含年度试卷原件 PDF/DOCX、私人复核资料、账号信息、真实 API Key 或签名凭证；`public/papers/`、`private/`、`.local/`、`*.apk` 等均被忽略。

---

# 源码与开发

这是拾题的**源码仓库**：Vue 3 + Capacitor 写的安卓离线刷题 App，代码可读、可改、可自己打包；刷题数据全部保存在本机。完整题库（39 套 6,416 题）也在仓库里，安装包与更新日志发布在本仓库的 [Releases](https://github.com/zhen-1100/shiti/releases) 页面。

## 仓库里有什么，没有什么

| | 内容 |
|---|---|
| **有** | 完整前端源码（Vue 3 + TypeScript）、Capacitor 安卓壳、39 条单元测试、45 条端到端测试、构建/签名/发布脚本、6,416 道真题题库（`src/local/1994-2026.json.gz`）、考点索引与题图、开发文档 |
| **没有** | 原卷 PDF/DOCX、私人复核资料、API Key、签名证书 |

> 题库随源码放在 [`src/local/`](src/local/)：`1994-2026.json.gz` 是 gzip 压缩的 39 套 6,416 道真题（构建时自动解压，无需额外依赖），`topics.json.gz` 是考点索引，`figures/` 是 5 张题图。clone 后运行网页版就能直接刷全部年份。单元测试使用 `tests/fixture.ts` 里截取的 4 道真题作为夹具。

---

## 三步跑起来

### 1. 运行网页版

需要 [Node.js](https://nodejs.org/) 24 和 npm。在仓库根目录运行：

```sh
npm ci
npm run dev
```

打开终端显示的本地地址，注册一个本机账号，进入「刷题」即可看到 39 套历年真题并开始练习。生产构建用 `npm run build`，输出在 `dist/`。

**注册后可以这样试：** 点首页的「立即开始」，故意答错第一题并收藏，再打开错题本把它做对，回到首页后待复习数量会减少、收藏仍在、正确率会保留两次作答的数据。

> 网页版只用于开发和预览；安卓安装包请到本仓库的 [Releases](https://github.com/zhen-1100/shiti/releases/latest) 下载。

### 2. 跑测试

```sh
npm test
npx playwright install chromium
npm run test:e2e
```

- `npm test`：39 条单元测试，覆盖认证、判分、计分、题库格式、主题等。
- `npm run test:e2e`：45 条 Playwright 测试，覆盖注册登录、练习/模考、答题卡配色、300 分总分、导题、备份、更新、夜间模式等。仓库已自带年度题库，依赖真题的用例会直接运行；删掉 `src/local/` 时会自动跳过。
- Windows 已安装 Edge 时，可在 PowerShell 里设置 `$env:TEST_BROWSER="msedge"`，跳过安装 Chromium。

### 3. 打安卓安装包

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
| [`src/views/`](src/views/) | 首页、题库、成绩报告、登录、我的 |
| [`src/components/`](src/components/) | 答题页、答题卡、导题、备份、更新、AI 答疑等组件 |
| [`src/quiz.ts`](src/quiz.ts) | 题型、判分规则、题型标签 |
| [`src/study.ts`](src/study.ts) | 学习统计、错题本、学习报告、300 分制计分 |
| [`src/usePractice.ts`](src/usePractice.ts) | 一次练习/模考的完整流程与断点续答 |
| [`src/storage.ts`](src/storage.ts) | IndexedDB 本机存储（按账号分库） |
| [`src/tutor.ts`](src/tutor.ts) · [`src/tutor/`](src/tutor/) | AI 答疑路由、题库检索与 Markdown 渲染 |
| [`src/importBank.ts`](src/importBank.ts) · [`src/documents.ts`](src/documents.ts) · [`src/ocr.ts`](src/ocr.ts) | 自定义导题、文档解析与 OCR |
| [`src/update.ts`](src/update.ts) | 应用内更新检查与校验 |
| [`src/local/`](src/local/) | 39 套 6,416 道真题题库（`1994-2026.json.gz`）、考点索引 `topics.json.gz`、5 张题图 `figures/` |
| [`android/`](android/) | Capacitor 安卓工程与原生插件（AppUpdate、ApiVault、AnswerStream 等） |
| [`e2e/`](e2e/) · [`tests/`](tests/) | 端到端测试与单元测试 |
| [`scripts/`](scripts/) | 题库整理、APK 校验、签名与发布脚本 |
| [`docs/`](docs/) | 入门文档与截图 |

### 从哪里开始读代码

- [第一课：答题、判分与错题本](docs/01-practice.md)
- [第二课：页面布局和 VS Code 入门](docs/02-layout.md)
- 题目与判分规则：[`src/quiz.ts`](src/quiz.ts)
- 练习流程：[`src/usePractice.ts`](src/usePractice.ts)
- 本机存储：[`src/storage.ts`](src/storage.ts)
- 界面入口：[`src/App.vue`](src/App.vue)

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
    E --> F[(IndexedDB)]
    B --> G[答题与背题]
    C --> G
    G --> F
    G --> H[LangGraph.js 意图路由]
    H --> I[关键词与章节向量检索]
    I --> J[离线提示和相似题]
    I --> K[可选模型接口]
    K --> L[引用题号及答案冲突检查]
    F --> M[复习计划与本机备份]
```

---

## 题库与年度资料

整理后的年度题库随源码提供，放在 [`src/local/`](src/local/)：

- [`1994-2026.json.gz`](src/local/1994-2026.json.gz)：gzip 压缩的 39 套、6,416 道真题（约 2.1 MB，解压后约 6.9 MB JSON），每套包含 `id`、`name`、`topic` 和 `questions`；每题包含题干、选项、正确选项、解析、提示、题型和考点链接。
- [`topics.json.gz`](src/local/topics.json.gz)：考点索引（约 20 KB），按学科和章节组织题目编号。
- [`figures/`](src/local/figures/)：5 张题图（心电图、影像等），已压缩到手机屏宽。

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

- 「我的 → 接入 API」支持 OpenAI 兼容的 Chat Completions 接口；不配置也能使用离线提示、相似题和全部刷题功能。
- 安卓端用 Android Keystore 管理每个账号的加密密钥，使用 AES-GCM 加密 API 配置；网页版只在页面内存中使用密钥，刷新或退出后清除。
- 联网提问会把题目、用户选项、本题最近三轮对话及最多两道相关题发给所选服务商；使用自定义接口前请核对域名。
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

## 检索评估

本机评估将最新年份整卷留作测试，使用往年题构建检索索引，并隐藏查询题的考点标签。仅统计至少有一个相同完整考点标签出现在往年题中的查询。2026 年共 164 题，其中 111 题满足条件。以 6,192 道往年题为检索库，首条结果命中 51 题，前三条至少一条命中 66 题。此处只衡量完整考点标签重合，不能据此推断模型讲解正确率。可在开发服务器运行时执行 `node scripts/eval-retrieval.mjs` 复核。

## 验证范围

- 浏览器测试使用模拟接口覆盖多轮问答与流式传输；OCR 回归样本为合成印刷题。两者均不代表真实模型的回答质量或任意来源试卷的识别率。
- Android 原生文件选择、相机、流式联网和系统返回键仍需真机验证。
- 自动比对不能替代专业复核；题库为整理后的回忆版真题，可能与原卷存在差异，仅供备考练习。

---

## 开发常见问题

- **clone 后就有完整题库吗？** 有。`src/local/` 已包含 39 套 6,416 题（`.json.gz`，构建时自动解压）；单元测试使用 `tests/fixture.ts` 里截取的 4 道真题。
- **`npm run test:e2e` 报缺少浏览器？** 运行 `npx playwright install chromium`；Windows 已装 Edge 时设置 `TEST_BROWSER=msedge` 即可。
- **为什么有些测试被跳过？** 依赖 `src/local/` 年度题库的用例在缺少题库时会自动跳过；仓库已自带题库，正常不会跳过。
- **网页版能长期使用吗？** 可以 `npm run dev`，或 `npm run build` 后把 `dist/` 部署为静态站点；浏览器端调用模型接口需要服务商允许跨域。
- **安卓构建失败？** 检查 JDK 21、Android SDK Platform 36、Build Tools 36.0.0 以及 `JAVA_HOME`、`ANDROID_HOME`；首次构建需要联网下载 Gradle 依赖。
- **怎么参与开发？** 见 [CONTRIBUTING.md](CONTRIBUTING.md)。

---

## 许可与第三方

- 拾题原创代码采用 [MIT License](LICENSE)，署名 zhen-1100。使用、修改和分发时请保留版权与许可声明。
- 题库、试卷、题图和第三方材料不在本项目 MIT 授权范围内。第三方题目、图像、语言数据和依赖各自保留原有权利，项目源码许可不涵盖这些材料。
- 题库为整理后的回忆版真题，仅供个人学习备考使用，请勿用于商业用途；如权利人认为内容不妥，可通过 [Issues](https://github.com/zhen-1100/shiti/issues) 告知，我们会尽快处理。
- 依赖版本见 [package-lock.json](package-lock.json)，主要依赖与许可见 [第三方说明](THIRD_PARTY.md)。
