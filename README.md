# 拾题 · 考研 306 西医综合刷题

按年份模考，按考点练习，交卷后查看得分和错题。内置 **1988–2026 年共 39 套、6,416 道回忆版真题**，支持安卓离线使用和电脑本地运行。

[下载安卓 APK](https://github.com/zhen-1100/shiti/releases/latest) · [启动电脑网页版](#本地网页版) · [下载完整题库](https://github.com/zhen-1100/shiti/raw/refs/heads/main/src/local/1994-2026.json.gz) · [开发指南](docs/development.md)

| 首页 | 历年真题 | 答题卡 | 成绩报告 |
|---|---|---|---|
| <img src="docs/screenshots/home.png" width="200" alt="学习概览"> | <img src="docs/screenshots/years.png" width="200" alt="选择年份"> | <img src="docs/screenshots/card.png" width="200" alt="答题卡"> | <img src="docs/screenshots/result.png" width="200" alt="模考成绩"> |

## 安卓版

在[最新发布页](https://github.com/zhen-1100/shiti/releases/latest)的 Assets 中下载文件名以 `-release.apk` 结尾的安装包。已安装调试版的用户请选 `-debug.apk` 覆盖升级。支持 Android 7.0 及以上。

应用内可按学科重练错题、收藏题目、导入自己的试卷。2017 年起的年度整卷支持 300 分制计分。AI 讲解需要自行配置模型接口，日常刷题可离线使用。[安装、升级与常见问题](docs/android.md)

## 本地网页版

1. Windows 安装 Python 3.11 或更高版本、Node.js 24，下载并解压[项目源码](https://github.com/zhen-1100/shiti/archive/refs/heads/main.zip)。
2. 双击 `启动拾题网页版.bat`。首次运行需要联网安装依赖并构建网页。
3. 在 [127.0.0.1:8000](http://127.0.0.1:8000/) 注册本机账号。使用时保持终端开启，按 Ctrl+C 停止服务。

网页通过 FastAPI 读取题库、提交答案，SQLite 将数据存入 `.local/web/shiti.sqlite3`。同一台电脑更换浏览器后可登录原账号续答。更新源码或移动项目之前请导出备份。

手机和电脑各自保存学习记录。迁移时从「我的 → 设置 → 本机备份」导出 JSON，再在目标账号恢复。**恢复会覆盖目标账号的学习记录。**

### 教材检索与 AI 评估

网页端支持本地 PDF 分段检索、原文页码跳转和题后答疑。登录后点击右下角「问拾题」即可自由提问，勾选「查教材」可附上本机检索到的段落。可用同一批题对比不同检索方案下的模型回答。教材由使用者在本机导入。[建库和评估说明](docs/library.md)

## 题库下载

[真题与解析](https://github.com/zhen-1100/shiti/raw/refs/heads/main/src/local/1994-2026.json.gz) · [考点索引](src/local/topics.json.gz) · [5 张题图](src/local/figures/)

题库沿用文件名 `1994-2026.json.gz`，实际从 1988 年开始。用 7-Zip 或 gzip 解压即可读取 JSON。题库可能与原卷有差异，欢迎[反馈题号及问题](https://github.com/zhen-1100/shiti/issues)。

## 源码与开发

Vue 3 和 TypeScript 实现练习、模考与报告。安卓端采用 Capacitor 和 IndexedDB，本地网页版采用 FastAPI 和 SQLite。

[架构与运行说明](docs/development.md) · [判分流程](docs/01-practice.md) · [贡献指南](CONTRIBUTING.md) · [自动化测试](https://github.com/zhen-1100/shiti/actions)

早期原型 `kaoyan-306-medical-quiz` 已停止维护，后续更新发布在本仓库。

## 许可与第三方

- 拾题原创代码采用 [MIT License](LICENSE)，署名 zhen-1100。使用、修改和分发时请保留版权与许可声明。
- 题库、试卷、题图和第三方材料不在本项目 MIT 授权范围内。第三方题目、图像、语言数据和依赖各自保留原有权利，项目源码许可不涵盖这些材料。
- 题库为整理后的回忆版真题，仅供个人学习备考使用，请勿用于商业用途；如权利人认为内容不妥，可通过 [Issues](https://github.com/zhen-1100/shiti/issues) 告知，我们会尽快处理。
- 依赖版本见 [package-lock.json](package-lock.json)，主要依赖与许可见 [第三方说明](THIRD_PARTY.md)。
