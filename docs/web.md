# 在自己的电脑上运行拾题

[返回项目首页](../README.md) · [导入教材与启用语义检索](library.md) · [开发与测试](development.md)

网页版把 Vue 前端和 FastAPI 后端放在同一台电脑上运行。浏览器通过 `http://127.0.0.1:8000/` 访问页面和接口，SQLite 保存本机账号、试卷和作答记录。使用内置题库只需完成下面的基础安装。无需购买服务器、配置 Docker 或另装数据库。

## Windows 快速启动

1. 安装 64 位 [Node.js 24](https://nodejs.org/) 和 [Python 3.11 或更高版本](https://www.python.org/downloads/)。安装 Python 时启用加入 PATH 的选项，安装后重新打开终端。
2. 下载[源码 ZIP](https://github.com/zhen-1100/shiti/archive/refs/heads/main.zip)，解压到可写目录，例如 `D:\shiti`。打开这一层应能同时看到 `package.json`、`backend`、`src` 和 `启动拾题网页版.bat`。
3. 双击 **启动拾题网页版.bat**。首次启动需要联网安装 npm 包与 Python 依赖，再构建网页。等待终端出现 `Uvicorn running on http://127.0.0.1:8000`。
4. 浏览器会自动打开[本机首页](http://127.0.0.1:8000/)。点「还没账号？去注册」，账号长度为 2–32 个字符，不能包含空格。密码长度为 6–128 个字符。账号只用于这份本机数据库。
5. 保持终端开启。关闭浏览器标签页后仍可重新打开网址。要停服，请回到启动窗口按 Ctrl+C。下次双击同一个脚本即可。

第一次启动时，程序会从 `src/local/` 将年度试卷和考点索引写入 SQLite。首次启动完成后，日常刷题可以离线使用。题库、正式 APK 和教材是三种不同的文件，运行网页版无需另行下载题库或 APK。

## 用一道题验证安装

| 选择年份 | 提交前选择答案 | 查看答题卡 |
|:---:|:---:|:---:|
| <img src="screenshots/years.png" width="220" alt="从历年真题选择年份"> | <img src="screenshots/practice.png" width="220" alt="选择选项并确认答案"> | <img src="screenshots/card.png" width="220" alt="答题卡显示作答进度和交卷入口"> |

1. 点「刷题 → 历年真题 → 2024」，在练习模式下作答，点「确认答案」。点击右上角书签收藏一道题。
2. 在出现判题结果后返回首页，刷新浏览器，点「继续上次答题」检查进度。点「收藏」查看刚才标记的题目。
3. 切换到「模考」可练习交卷后统一判分。点击底部答题卡，检查已选和未答题，再点「交卷 → 确认交卷」。年度整卷自 2017 年起显示 300 分制成绩。
4. 需要自定义题库时点「刷题 → AI 导题」。选择文件或粘贴题目，预览并校对答案，再确认入库。想用 PDF 作为答疑资料时，改用[教材建库流程](library.md)。

## 手动安装和启动

适合希望指定 Python 环境、查看安装错误或自行更新源码的用户。下面与双击脚本是两种启动方式，任选一种即可。所有命令均在项目根目录执行。

### Windows PowerShell

先检查环境。`node -v` 应显示 `v24.x`，Python 版本应至少为 3.11。

```powershell
node -v
npm.cmd -v
python --version
```

首次手动安装可以使用脚本也能识别的虚拟环境。直接调用其中的解释器即可，无需修改 PowerShell 执行策略。

```powershell
python -m venv .local\web\venv
.\.local\web\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
npm.cmd ci
npm.cmd run build:web
.\.local\web\venv\Scripts\python.exe -m backend
```

以后只需运行最后一行，或者双击启动脚本。如果终端只识别 `py`，可以先用 `py -3 -m venv .local\web\venv` 创建环境，再运行后面四行。

### macOS 或 Linux

```bash
python3 -m venv .local/web/venv
source .local/web/venv/bin/activate
python -m pip install -r backend/requirements.txt
npm ci
npm run build:web
python -m backend
```

每次新开终端后先进入项目根目录，重新激活虚拟环境，再运行 `python -m backend`。在已激活的环境中，`npm run start:web` 启动同一后端。

### 改用其他端口

若 8000 已被占用，可以直接用 Uvicorn 在回环地址启动。下面的命令使用 8010 端口，运行前应已完成网页构建。

```powershell
.\.local\web\venv\Scripts\python.exe -m uvicorn backend.app:app --host 127.0.0.1 --port 8010
```

在浏览器手动打开 [127.0.0.1:8010](http://127.0.0.1:8010/)。默认端口下可通过 [接口文档](http://127.0.0.1:8000/docs) 检查后端是否启动。

## 按需增加功能

| 功能 | 需要完成的步骤 | 验证方式 |
|---|---|---|
| 按词检索教材 | 按[本地建库](library.md#本地建库)导入 PDF | 在首页打开「教材知识库」，查看书本数、页数和段落数 |
| 语义检索 | 安装可选 Python 包，放入 BGE-M3 文件，运行 `python -m backend.dense` | 「自动检索」的结果上方出现 `BM25 + BGE-M3` |
| 本地重排 | 放入重排模型及分词器 | 结果上方出现「BGE 本地重排」 |
| AI 生成回答 | 在「我的 → 接入 API」填写服务商配置 | 点击「测试连接」后启用，在「问拾题」里提问 |

教材检索和 AI 生成可以单独使用。想在本机核对原文，可以保持 API 未配置，勾选「查教材」后展开结果。

## 数据位置与迁移

| 相对项目根目录的路径 | 用途 |
|---|---|
| `.local/web/shiti.sqlite3` | 账号、题库、答题记录、对话和自定义题库 |
| `.local/web/library/` | 本机教材 PDF 副本、全文索引和 `bge-m3/` 向量文件 |
| `.local/models/` | 可选的 ONNX 权重和分词器 |
| `.local/web/dist/` | `npm run build:web` 生成的静态网页 |
| `.local/web/venv/` | 上面手动安装流程创建的 Python 虚拟环境 |

**迁移学习进度**。在「我的 → 设置 → 本机备份」导出 JSON，去目标设备注册或登录后恢复。恢复会覆盖目标账号的学习记录。对话、模型密钥、教材和模型文件不随 JSON 迁移。

**保留整套网页数据**。先按 Ctrl+C 停止服务，再将 `.local/web/` 中的数据库及同名附属文件、`library/` 和 `.local/models/` 复制到安全位置。在新目录中重新安装依赖，恢复这些数据后启动。使用另一台电脑或另一份源码目录时，要确认它指向正确的数据库。使用同一服务的不同浏览器可登录同一个账号。

## 更新版本

先备份，再关闭服务。如果使用 Git，在项目根目录执行 `git pull --ff-only`。若下载 ZIP，请解压到新目录并按上面的迁移步骤保留原数据。前端构建结果会被启动脚本复用，更新源码后要主动重新构建。

```powershell
npm.cmd ci
npm.cmd run build:web
.\.local\web\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.local\web\venv\Scripts\python.exe -m backend
```

以上命令假设使用手动安装的虚拟环境。若双击脚本时已使用系统 Python，可用同一环境中的 `python` 替换解释器路径。后端重启时会检查内置题库版本。更换自己的教材时请重新建立教材索引。

## 常见问题

| 现象 | 处理方法 |
|---|---|
| 双击后窗口报错 | 在项目目录打开 PowerShell，运行 `.\启动拾题网页版.bat`，查看最早出现的报错。核对版本、网络及目录写入权限 |
| 找不到 `package.json` | 进入真正包含该文件的源码目录。解压 ZIP 时可能多出一层 `shiti-main` |
| 浏览器提示连接被拒绝 | 确认终端仍在运行，并使用启动日志显示的端口。若端口冲突，按上文切换到 8010 |
| 只看到离线版，找不到教材入口 | `npm run dev` 用于预览离线前端。运行 `npm.cmd run build:web` 和 `python -m backend` 后访问 8000 端口 |
| 页面仍是旧版本 | 重新构建网页、重启后端，在浏览器按 Ctrl+F5 强制刷新 |
| 无法登录原账号 | 确认运行目录和 `.local/web/shiti.sqlite3` 的位置。安卓账号与电脑账号各自保存在设备上 |
| 检索没有结果或模型未出现 | 对照[教材与模型排错](library.md#故障排查)，核对文字层、模型目录和 Python 环境 |
