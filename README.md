# 拾题

用手机离线练题，也可以在电脑浏览器里练习。第一版用 8 道原创样题验证答题、判分、解析、错题复习和收藏流程。题目覆盖心电图基础与 SQL 查询，**不包含历年真题**。医学样题仅用于演示，知识点参考 [NCBI Bookshelf 的心电图基础章节](https://www.ncbi.nlm.nih.gov/sites/books/NBK594493/)。

## 试用

选择生理学，故意答错第一题，收藏后返回首页。打开错题本，答对后再回首页。待复习数量会减少，收藏仍在，正确率会保留两次作答的数据。

- 安卓安装包内置界面和样题，可离线运行。Web 版需通过开发服务器或静态站点加载。
- 无需注册。浏览器和安卓端分别用 IndexedDB 保存练习记录。清除站点数据或卸载应用可能丢失记录。
- 每道题保存作答次数、正确次数、最近一次判分和时间。未提交的选择不保存。

## 开发

使用 Node.js 24 和 npm。在仓库根目录运行以下命令。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。生产构建使用 `npm run build`，输出在 `dist/`。

## 自动化测试

```sh
npm test
npx playwright install chromium
npm run test:e2e
```

Windows 已安装 Edge 时，可以在 PowerShell 设置 `$env:TEST_BROWSER="msedge"`，跳过安装 Chromium。

## Android 调试包

准备 JDK 21、Android SDK Platform 36、Build Tools 35.0.0，设置 JAVA_HOME 和 ANDROID_HOME。首次构建需要下载 Gradle 依赖。

```powershell
npm run android:sync
Set-Location android
.\gradlew.bat :app:assembleDebug
```

生成文件为 `android/app/build/outputs/apk/debug/app-debug.apk`。每次修改前端代码后需重新同步和构建。调试包只用于测试。

## 从哪里开始读代码

- [第一课，答题、判分与错题本](docs/01-practice.md)
- [题目与判分规则](src/quiz.ts)
- [练习流程](src/usePractice.ts)
- [本机存储](src/storage.ts)
- [界面](src/App.vue)

## 后续计划

1. 自定义题库导入，先做 DOCX 与文字型 PDF，再接入扫描件 OCR。保留来源、页码和待校对项，缺答案时不自动补答案。
2. 另行核对 306 年度试卷。旧题库、私人文档和模型凭据不进入仓库。
3. 增加可选登录与跨设备同步，保留免登录练习。服务端优先采用 FastAPI 和 MySQL。
4. 试做 LangGraph 本题答疑，引用经校验的资料。验证无依据时的回答与引用质量，再开放教材检索。

以上功能尚未交付。
