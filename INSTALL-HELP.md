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
| 桌面会话 | 正常登录的交互式桌面（不要用远程终端 / 服务 / 沙箱环境） |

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

注意两点：

- 若 Electron 下载缓慢或失败，可先用 `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm install` 跳过二进制下载（Electron 二进制已随依赖提供）。
- 确认 npm 没有关闭安装脚本：运行 `npm config get ignore-scripts`，结果应为 `false`；否则 Electron 二进制、esbuild、koffi 等原生模块不会被正确安装，启动时会报 `Electron not found`。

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
- 生成**低占用贴图**（最长边 ≤2048px）到 `assets/model/*.low/`，以及 `大肥鱼.model3.low.json`（供设置里的「低占用模式」使用）；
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

> ⚠️ **务必在正常桌面环境启动**：从 AI 助手、远程终端、服务进程等环境拉起（尤其是带 `--no-sandbox`）会导致 Windows 拒绝创建系统托盘图标。请双击 `start.bat` 启动。

---

## 6. 常见问题

### 启动时报 `Electron not found`

依赖未安装完整，运行 `npm install`。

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
3. 若在沙箱 / 非交互环境启动，Windows 会拒绝创建托盘图标，请改在桌面双击 `start.bat`。
