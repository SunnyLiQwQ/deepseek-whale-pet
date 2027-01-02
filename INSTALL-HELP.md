# 安装与运行指南

本文件介绍如何从零开始，把「Deepseek Whale Pet（大肥鱼桌宠）」从仓库拉取、配置环境，到成功运行起来。

## 目录

1. [前置条件](#1-前置条件)
2. [获取代码](#2-获取代码)
3. [安装依赖](#3-安装依赖)
4. [准备模型资源](#4-准备模型资源)
5. [启动](#5-启动)
6. [常见问题](#6-常见问题)

---

## 1. 前置条件

开始前请确认满足以下条件：

| 项目 | 要求 |
| --- | --- |
| 操作系统 | Windows 10 / 11（桌宠依赖 Win32 API） |
| Node.js | ≥ 22.12（含 npm） |
| Git | 可选，仅 clone 仓库时需要 |
| 桌面会话 | 正常登录的交互式桌面（低完整性 / 沙箱 / 服务 / 非交互会话可能无法创建托盘） |

检查 Node.js 版本（PowerShell 或 CMD）：

```powershell
node --version
npm --version
```

如果 `node --version` 低于 `v22.12.0`，请先到 [Node.js 官网](https://nodejs.org/) 下载安装 LTS 版本。

---

## 2. 获取代码

### 方式一：git clone（推荐）

```powershell
git clone <仓库地址>
cd deepseek-whale-pet
```

> 把 `<仓库地址>` 换成实际的仓库 URL。

### 方式二：下载 ZIP 解压

1. 在仓库页面点击「Code → Download ZIP」下载压缩包；
2. 解压到任意目录（例如 `D:\apps\deepseek-whale-pet`）；
3. 进入解压后的目录。

> ⚠️ ZIP 方式解压的文件都带「来源标记」，首次启动前需先整体解封（见 [常见问题](#6-常见问题)）。

---

## 3. 安装依赖

在项目目录下运行：

```powershell
npm install
```

这一步会安装 Electron、PixiJS、Live2D 运行库等依赖。

注意：

- **Electron 二进制需要单独下载**：仓库锁定的是 `electron@45.5.0`，它自身没有 postinstall 脚本，`npm install` 只会安装 Electron 的 JS 包，不会自动下载二进制。本项目在 `package.json` 中增加了 `postinstall` 脚本（`scripts/ensure-electron.mjs`），会在 `npm install` 结束后检查 `node_modules\electron\dist\electron.exe`，缺失时自动调用 Electron 自带的 `install.js` 下载。
- 安装完成后确认 `node_modules\electron\dist\electron.exe` 存在。如果仍然缺失，运行：
  ```powershell
  node node_modules\electron\install.js
  ```
  或 `npx install-electron`。再重复执行 `npm install` 不会下载二进制。
- 若自动下载失败（网络问题），可先设置镜像再重试，例如 PowerShell：`$env:ELECTRON_MIRROR='https://npmmirror.com/mirrors/electron/'; node node_modules\electron\install.js`。也可以手动下载 `electron-v45.5.0-win32-x64.zip`，解压到 `node_modules\electron\dist`（确保其中有 `electron.exe`），并把 `electron.exe` 写入 `node_modules\electron\path.txt`（无换行）。
- 设置 `ELECTRON_SKIP_BINARY_DOWNLOAD=1` 会跳过自动下载；之后仍需手动运行 `node node_modules\electron\install.js`。
- 确认 npm 允许执行安装脚本：`npm config get ignore-scripts` 应为 `false`。npm 11 还有 `allowScripts` 白名单，安装时可能提示 `esbuild` / `koffi` 的安装脚本未获批准；可用 `npm install-scripts ls` 查看，按需 `npm install-scripts approve esbuild koffi`。本项目的 esbuild / koffi 原生二进制通常已随平台包提供，无需额外批准也能运行。

---

## 4. 准备模型资源（必需，一次性）

角色模型为**免费配布**模型，出于许可要求**不随仓库分发**，需自行获取后导入。

1. 从模型作者处下载模型（原画及拆分：神宫凉子；Live2D 建模：霓虹猫_NeonNeko）；
2. 解压后得到包含 `大肥鱼.model3.json`、`大肥鱼.moc3` 等文件的模型目录；
3. 在项目目录运行：

```powershell
npm run prepare:model
```

`prepare:model` 会：

- 复制模型资源到 `assets/model/`；
- 生成**低占用贴图**（最长边 ≤1024px）到 `assets/model/*.low/` 与 `大肥鱼.model3.low.json`，以及**均衡贴图**（最长边 ≤2048px）到 `assets/model/*.low2048/` 与 `大肥鱼.model3.low2048.json`（供设置里的「性能优化」使用）；
- 生成系统托盘图标 `assets/icon.png` / `assets/icon.ico`；
- 生成渲染层清单 `src/renderer/pet/model-manifest.json`。

> 从旧版本升级后请重新运行一次 `npm run prepare:model`，否则缺少低占用贴图变体。

若模型目录不在默认位置（默认查找项目父目录下的 `DeepSeekLive2D\DeepSeek`），用环境变量指定：

```powershell
# PowerShell
$env:LIVE2D_SOURCE = "D:\path\to\DeepSeek"
npm run prepare:model
```

> 把 `D:\path\to\DeepSeek` 换成你实际解压出的模型目录路径。

---

## 5. 启动

### 推荐：双击 `start.bat`

在项目目录双击 `start.bat`，它会自动完成：

1. 清除干扰 Electron 的环境变量；
2. 检查 Electron 二进制是否存在；
3. 解除 Electron 二进制的「来源标记」；
4. 构建渲染层；
5. 启动桌宠。

### 或者命令行启动

```powershell
npm start
```

启动后，大肥鱼会出现在屏幕右下角；右键点击桌宠或系统托盘图标可打开设置。

> ⚠️ **建议在正常桌面环境启动**：在低完整性 / 沙箱目录、非交互会话或带 `--no-sandbox` 启动时，Windows 可能拒绝创建系统托盘图标。中完整性、正常交互式桌面会话下从终端（例如代理终端）运行 `start.bat` 通常也能正常创建托盘；若无法创建，请改为在正常桌面中双击 `start.bat`。

---

## 6. 常见问题

### 启动时报 `Electron not found`

说明 `node_modules\electron\dist\electron.exe` 不存在。`electron@45.5.0` 不会在 `npm install` 时下载二进制，请运行：

```powershell
node node_modules\electron\install.js
```

或 `npx install-electron`。若 `node_modules\electron` 本身不存在，先运行 `npm install`。下载失败时可设置镜像或手动解压 Electron 压缩包（见「3. 安装依赖」）。

### 弹出「无法验证发布者」

Electron 开发版二进制**未签名**，Windows 对未签名的 exe 都会弹这个提示，属正常现象，点「运行 / 是」即可，不影响使用。

> `Unblock-File` 只能去掉文件自带的「来源标记」（对应「Windows 已保护你的电脑」那类拦截），**无法**消除「无法验证发布者」提示——要彻底消除必须对二进制做代码签名（开发版没有）。

### 双击 start.bat 没反应（或一闪而过）

多半是项目被放进了「低完整性」目录（例如 AI 助手的沙箱工作区 `default-workspace`）。低完整性目录里的 Electron 会以低权限运行，无法写入 `%APPDATA%`，启动即崩溃（退出码 `0x80000003`）。

`start.bat` 已内置检测与修复：启动时会自动把项目目录恢复为「中完整性」。若直接运行 `electron.exe` 仍失败，手动执行：

```powershell
icacls . /setintegritylevel "(OI)(CI)M" /C /Q
```

或者干脆把项目移动到普通目录（如 `D:\apps\deepseek-whale-pet`）再启动。

### 启动后没有窗口

多半是环境变量 `ELECTRON_RUN_AS_NODE=1` 导致 Electron 以纯 Node 模式运行。`start.bat` 已自动清除；请改用 `start.bat` 启动，不要直接运行 `electron.exe`。

### 提示「模型源未找到」

模型未下载，或 `LIVE2D_SOURCE` 路径不对，见 [准备模型资源](#4-准备模型资源)。

### 桌宠空白、看不到角色

模型未生成，运行 `npm run prepare:model`。

### 托盘图标看不到

1. 先点任务栏的「^」展开溢出区；
2. 若图标空白，说明 `assets/icon.png` 未生成，运行 `npm run prepare:model`；
3. 若在低完整性 / 沙箱 / 非交互会话中启动，Windows 可能拒绝创建托盘图标，请改在正常桌面会话中双击 `start.bat`。
