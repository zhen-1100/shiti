# 第二课 · 找到你想改的页面

用 VS Code 打开项目根目录。按 Ctrl + P 输入 HomeView.vue，按 Ctrl + F 搜索“每日推荐”。你看到的文字和网页上的标题对应。试着改成“今日练习”，保存后在浏览器观察。这个操作不影响答题记录。

## 从路由入口找到页面

[App.vue](../src/App.vue) 未登录时只渲染 `LoginView`；登录后按 `tab` 显示五个主页面（底部导航栏类名为 `tab-bar`）。点击导航按钮会执行 `go` 更新 `tab` 并自动保存离开的练习。开始练习后 `active` 里有题目，导航栏隐藏并显示纸页答题视图；交卷或练习完成后在同一位置显示 `ResultView` 成绩报告。

| 想了解的内容 | 先看哪个文件 |
| --- | --- |
| 考研日期和主题 | [App.vue](../src/App.vue) |
| 学习概览、错题复习、每日推荐 | [HomeView.vue](../src/views/HomeView.vue) |
| 日历格子和月份切换 | [StudyCalendar.vue](../src/components/StudyCalendar.vue) |
| 年份、考点、粘贴导题 | [BankView.vue](../src/views/BankView.vue) |
| 错题与收藏共用的列表 | [QuestionList.vue](../src/components/QuestionList.vue) |
| 成绩报告与逐题回看 | [ResultView.vue](../src/views/ResultView.vue) |
| 登录与注册 | [LoginView.vue](../src/views/LoginView.vue) |
| 本机账号与密码校验 | [src/auth](../src/auth/session.ts) |
| 安卓返回键与侧滑返回 | [src/navigation/back.ts](../src/navigation/back.ts) |
| 配色、间距、深色模式 | [style.css](../src/style.css) |

## 从一次答题理解两个数据口径

同一天做两遍同一道题，第一次答错，第二次答对。今日刷题为 1，正确率为 50%。前者来自日期对应的去重题号列表，后者来自每次判分的累计值。

[storage.ts](../src/storage.ts) 里的 submit 同时写入判分结果、学习日历和下一题进度。使用同一个 IndexedDB 事务可以避免其中一项写入失败后，其他项已经生效。切回首页再点继续，不会给已经提交的题重复记分。应用只保留最近一组练习的草稿。

## 面试时可以试着说

我把不同题目的数量和总作答次数分开统计，这样重复练习不会虚增刷题量。第一次改版时旧数据只有每道题最后一次练习的时间，我只迁移有依据的记录，没法还原更早的打卡日期。

## 运行项目

在 VS Code 的终端里运行 `npm run dev -- --port 5196 --strictPort`。如果 5196 上已经在运行拾题，直接打开 http://127.0.0.1:5196/ 即可。浏览器会按站点来源隔离数据，换端口或把 127.0.0.1 改成 localhost 后，看见的可能是另一份记录。

调试安卓时用 Android Studio 打开 android 子目录。修改 Vue 文件后先在项目根目录运行 `npm run android:sync`，再在 Android Studio 里运行。不要改 dist 或安卓 assets 下的构建产物。
