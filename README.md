<p align="center">
  <img src="src/assets/shiti-logo.svg" width="72" alt="拾题标志">
</p>

# 拾题 · 考研 306 西医综合

[![在线体验](https://img.shields.io/badge/在线体验-立即刷题-137463?style=for-the-badge)](https://zhen-1100.github.io/shiti/)

[![自动化检查](https://github.com/zhen-1100/shiti/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/zhen-1100/shiti/actions/workflows/check.yml)

拾题把历年真题、错题复习和教材查证放在同一套练习流程里。内置 **1988–2026 年的 39 套回忆版真题，共 6,416 道**。在安卓手机上可以离线刷题，在电脑上可以用自己的 PDF 建立知识库，从一道错题跳到教材原文。

**[下载安卓 APK](https://github.com/zhen-1100/shiti/releases/latest) · [下载源码 ZIP](https://github.com/zhen-1100/shiti/archive/refs/heads/main.zip) · [本地部署](docs/web.md) · [下载题库](https://github.com/zhen-1100/shiti/raw/refs/heads/main/src/local/1988-2026.json.gz)**

| 学习首页 | 逐题练习 | 答题卡 | 整卷报告 |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/home.png" width="210" alt="首页的学习概览、每日推荐和教材入口"> | <img src="docs/screenshots/practice.png" width="210" alt="2024 年第 1 题选择答案"> | <img src="docs/screenshots/card.png" width="210" alt="答题卡区分正确、错误、已选和未答"> | <img src="docs/screenshots/result.png" width="210" alt="2024 年整卷得分、分题型正确率和错题入口"> |

截图来自本地网页版的演示账号。日期、作答记录和分数是演示数据。点击图片可以查看大图。

## 选择使用方式

| 想做什么 | 从哪里开始 | 需要准备 |
|---|---|---|
| 直接刷题、模考、复习错题 | [在线体验](https://zhen-1100.github.io/shiti/) | 手机或电脑浏览器，免安装、免注册 |
| 用手机刷题、模考、复习错题 | [安卓安装指南](docs/android.md) | Android 7.0 及以上，首次安装选 `-release.apk` |
| 用电脑刷题、保存进度 | [本地网页版](#本地网页版) | Node.js 24、Python 3.11+，首次安装依赖需要联网 |
| 按知识点检索教材、跳转 PDF 页码 | [本机建库](docs/library.md) | 网页版和自己有权使用的文字型 PDF |
| 用自然语言查找教材段落 | [语义检索与重排](docs/library.md#本机语义检索) | 可选的两套 ONNX 模型，支持 CPU 推理 |
| 让 AI 解释选项或对比回答效果 | [配置模型与评估](docs/library.md#答疑与模型接口) | 支持 Chat Completions 的 HTTPS 接口、模型名和密钥 |

**在线体验版**打开后点「立即开始」练习，或在「刷题」选择年份。进度只保存在当前浏览器，清除网站数据或关闭无痕窗口可能丢失记录。AI 答疑可在「我的 → 接入 API」填写自己的密钥，接口需允许浏览器跨域访问，刷新后需重新填写。教材检索与多账号功能请使用[本地网页版](#本地网页版)。

在线体验版、安卓和本地网页版分别保存学习记录。换设备时，通过「我的 → 设置 → 本机备份」导出 JSON，在目标设备恢复。**恢复会覆盖目标位置的学习记录。**

## 本地网页版

1. 安装 [Node.js 24](https://nodejs.org/) 和 [Python 3.11 或更高版本](https://www.python.org/downloads/)，确保终端能识别 `node`、`npm` 和 `python`。
2. 下载并解压[源码 ZIP](https://github.com/zhen-1100/shiti/archive/refs/heads/main.zip)。在包含 `package.json` 的目录中双击 **启动拾题网页版.bat**。首次运行会安装依赖并构建网页。
3. 浏览器打开 [127.0.0.1:8000](http://127.0.0.1:8000/) 后，点击「去注册」创建本机账号。看到首页后就能开始刷题。使用期间保持终端开启，按 Ctrl+C 停止服务。

前端和 API 由同一个本地进程提供。SQLite 首次启动时自动导入题库。日常练习、判分、收藏和错题复习都可以离线使用。[手动安装、更新、备份与排错](docs/web.md)

## 从一道真题开始

- **练习**。进入「刷题 → 历年真题」选择年份，选好答案后点「确认答案」。按「考点顺序」进入同一题时可沿用作答记录。
- **模考**。切换到「模考」后可以改选，通过答题卡交卷。2017 年及以后的年度整卷会显示 300 分制成绩和分题型正确率。
- **复习**。从报告直接重做错题，或在错题本中按学科筛选。答对后自动移出，收藏可以继续保留。
- **导入试卷**。通过「刷题 → AI 导题」导入 DOCX、PDF、TXT、照片或粘贴文字。支持本机 OCR 和逐题校对，确认后加入自定义题库。

## 在网页里查教材

例如，做完心脏泵血相关的题，点击右下角「问拾题」，勾选「查教材」，再问“心脏每跳动一次要经历哪些阶段？”展开候选段落即可按页查看原文。若已接入模型，相关段落会随问题发往所选服务商，用于生成带引用的回答。

| 首页 → 教材知识库 | 右下角 → 问拾题 |
|:---:|:---:|
| <img src="docs/screenshots/library.png" width="420" alt="检索心动周期，显示本地重排结果和教材页码"> | <img src="docs/screenshots/tutor.png" width="420" alt="自由提问勾选查教材后返回五条带页码的本机检索结果"> |

演示环境导入了 6 本教材，覆盖 3,703 页、11,466 个段落。教材、模型权重和个人学习数据由使用者保存在本机。以上截图展示的是离线检索结果。

「本题答疑」围绕当前题干、选项和相关考点展开，接入模型后，答前可获取提示，答后可分析错因。「自由提问」面向医学考研题目和教材知识。两种模式分别保存对话。「查教材」默认关闭。

## 系统架构

```mermaid
flowchart TB
  UI["Vue 3 + TypeScript"]
  UI --> A["Android · Capacitor"]
  UI --> W["浏览器 · 本地网页版"]
  A --> IDB[("IndexedDB · 手机记录")]
  W --> API["FastAPI · 本机 API"]
  API --> DB[("SQLite · 题库与学习进度")]
  API --> R["教材检索与重排"]
  R --> KB[("PDF · 全文索引 · 向量文件")]
  UI --> T["问拾题 · 答疑路由"]
  T --> S["本机真题库 · 相似题"]
  T -->|"网页勾选查教材"| R
  T -.->|"用户接入后"| L["模型 API · 生成讲解"]
  classDef core fill:#145e50,stroke:#145e50,color:#fff
  classDef store fill:#e4f3ec,stroke:#488775,color:#153c34
  classDef app fill:#f1f6f4,stroke:#8daea2,color:#153c34
  classDef external fill:#fff3dc,stroke:#bf9044,color:#684621
  class UI,API,T core
  class IDB,DB,KB store
  class A,W,R,S app
  class L external
```

**检索增强生成（RAG）**。网页版先用 BM25 和 BGE-M3 分别召回候选，按倒数排名融合，再用 BGE Reranker 重排，按页去重后最多展示 5 条。未安装语义模型时可用 BM25 和 TF-IDF 组合检索。原文页码由检索结果提供，可点开核对模型引用。[检索流程与评估方法](docs/library.md)

## 题库下载

[真题与解析](https://github.com/zhen-1100/shiti/raw/refs/heads/main/src/local/1988-2026.json.gz) · [考点索引](https://github.com/zhen-1100/shiti/raw/refs/heads/main/src/local/topics.json.gz) · [5 张题图](src/local/figures/)

可用 7-Zip 或 gzip 解压并读取 JSON。题库可能与原卷有差异，欢迎附上年份、题号和具体问题提交 [Issue](https://github.com/zhen-1100/shiti/issues)。

## 源码与开发

[开发指南与测试](docs/development.md) · [判分流程](docs/01-practice.md) · [安卓构建](docs/development.md#安卓构建签名与发布) · [贡献指南](CONTRIBUTING.md) · [自动化检查](https://github.com/zhen-1100/shiti/actions)

早期原型 `kaoyan-306-medical-quiz` 已停止维护，后续更新发布在本仓库。

## 许可与第三方

- 拾题原创代码采用 [MIT License](LICENSE)，署名 zhen-1100。使用、修改和分发时请保留版权与许可声明。
- 题库、试卷、题图和第三方材料不在本项目 MIT 授权范围内。第三方题目、图像、语言数据和依赖各自保留原有权利，项目源码许可不涵盖这些材料。
- 题库为整理后的回忆版真题，仅供个人学习备考使用，请勿用于商业用途；如权利人认为内容不妥，可通过 [Issues](https://github.com/zhen-1100/shiti/issues) 告知，我们会尽快处理。
- 依赖版本见 [package-lock.json](package-lock.json)，主要依赖与许可见 [第三方说明](THIRD_PARTY.md)。
