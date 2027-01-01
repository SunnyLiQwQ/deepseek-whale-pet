# Deepseek Whale Pet

> 本桌宠基本由 DeepSeek V4 Pro 制作

一个基于 **Electron + PixiJS + Live2D Cubism** 的 Windows 桌面宠物。角色是「大肥鱼」——
DeepSeek 的 Q 版蓝发少女形象，安静地待在屏幕角落，陪你工作。

## 功能

- 🖥️ 无边框透明窗口，常驻桌面，不占任务栏（由系统托盘管理）。
- 🐟 鼠标移到身上时淡入一个极简侧栏（锁定 / 置顶 / 隐身 / 移至角落 / 设置 / 退出），移开后自动隐藏。
- 🔒 **锁定窗口**：锁定时不可拖动；解锁后可按住左键拖到任意位置（位置会被记住）。
- 📌 **置顶切换**：一键在最顶部与普通层级之间切换；「最底部」仍可在托盘菜单「窗口层级」中设置。
- 👻 **隐身模式**：只显示、不响应任何鼠标操作，鼠标穿透到后面的窗口，桌宠只跟随光标；当系统托盘图标无法显示时自动禁用（防止无法恢复）。
- 😊 **左键点击**：随机表情 + 台词气泡 + 轻微挤压回弹；可在设置中多选允许出现的「点击表情」。
- 🖱️ **右键点击**：打开设置（可在设置中关闭）。
- 👀 **光标跟随**：眼睛和身体会自然跟随鼠标。
- 💤 **待机小动作**：可多选（小表演 / 举手 / 狗尾巴草 / 竖手指），间隔可调；与点击表情冲突时动作优先。
- 🎨 **主题切换**：黑色 / 白色 / 米白色 / 浅蓝色 / 淡粉色 / 淡绿色，设置窗口与侧栏同步换色。
- 📐 **显示范围**：0%～100% 滑块，从「全身」平滑缩放到「半身」。
- 🧭 **侧栏位置**：上 / 下 / 左 / 右四向，滑入滑出动画方向与按钮排列（竖向 / 横向）自适应。
- 💾 **偏好导入 / 导出**：通过 json 文件（带版本号）保存或恢复偏好；严格校验、支持部分导入，不影响默认设置。
- ⚡ **低占用模式**（设置 → 系统，默认关闭）：开启后使用降采样贴图（显存约 592 MB → 64 MB）并在静止时把渲染刷新率降到 30fps，显著降低内存与 CPU/GPU 占用；关闭则回到完整贴图 + 60fps 的原有效果。切换时模型会短暂重新加载。开关状态会写入偏好文件（`lowPower`），并随偏好导入/导出。
- 🚀 **始终生效的轻量优化**：光标轮询只在鼠标移动时才发送 IPC（静止时降到约 2Hz 心跳），不改变任何可见行为。
- ⚙️ 完整的设置窗口，所有选项即时生效、自动持久化；「恢复默认」回到默认配置（右下角、间隔 30 秒、动作与点击表情全选）。

## 环境要求

- **Windows**（窗口层级 / 点击穿透依赖 Win32 API）
- **Node.js ≥ 22.12**（含 npm）
- **Git**（仅 clone 仓库时需要）
- **交互式桌面会话**（必须在正常桌面里双击启动，见下方注意事项）

## 部署注意事项（重要）

新手或自动化部署时最容易踩坑的地方，务必先读：

1. **Node.js 版本必须 ≥ 22.12**：Electron 45.5 的安装脚本要求 Node ≥ 22.12.0，低于此版本 `npm install` 可能报错或 Electron 二进制装不上。
2. **必须在正常桌面环境启动，不要用沙箱 / 非交互环境**：从 AI 助手、远程终端、服务进程等环境拉起（尤其是带 `--no-sandbox`）会导致 Windows **拒绝创建系统托盘图标**，日志报 `Unable to create status tray icon`。这是系统限制，无法用代码解决——请在桌面双击 `start.bat` 启动。
3. **不要直接双击 `electron.exe`**：请一律用 `start.bat`（或 `npm start`）。直接运行 `electron.exe` 既不带应用路径，又可能继承 `ELECTRON_RUN_AS_NODE=1`（来自其它 Electron 环境），会以 Node 模式运行、无窗口直接退出。
4. **确认 npm 会执行依赖的安装脚本**：若 npm 配了 `ignore-scripts=true` 或启用了 `install-scripts` 白名单，Electron 二进制、esbuild、koffi 的原生模块会被跳过，启动时报 `Electron not found`。安装前确认 `npm config get ignore-scripts` 为 `false`。
5. **模型文件不在仓库里**：出于许可要求，模型（`.moc3` / 贴图 / 表情 / 动作）不随仓库分发，需自行获取后运行 `npm run prepare:model`（见下文「快速开始」第 3 步）。
6. **若仓库是下载 ZIP 解压得到的（非 `git clone`）**：解压后所有文件（含 `start.bat`、`node_modules\electron\dist\electron.exe`）都带「来源标记」（Mark of the Web），双击时会弹「Windows 已保护你的电脑」。请在项目目录先执行一次整体解封：
   ```powershell
   Get-ChildItem -Recurse -File . | Unblock-File
   ```
   （`git clone` 得到的仓库没有此标记，可跳过这一步。`start.bat` 每次启动也会自动解封 Electron 二进制。）

## 快速开始

> 详情请见 [INSTALL-HELP.md](INSTALL-HELP.md)

### 1. 获取代码

```powershell
# 方式一：clone 仓库（推荐）
git clone <你的仓库地址>
cd deepseek-whale-pet

# 方式二：直接解压下载的 zip，进入项目目录
```

### 2. 安装依赖

```powershell
npm install
```

> 若 Electron 下载缓慢/失败，用 `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm install` 跳过。

### 3. 准备模型资源（必需，一次性）

模型为**免费配布**模型，出于许可要求**不随仓库分发**。请先从作者处获取模型
（原画及拆分：**神宫凉子**，B 站搜索「神宫凉子」进入主页获取；Live2D 建模：霓虹猫_NeonNeko），
解压后得到包含 `大肥鱼.model3.json`、`大肥鱼.moc3` 等的模型目录，然后运行：

```powershell
# PowerShell
# 默认按 ..\DeepSeekLive2D\DeepSeek 查找（即项目父目录下的 DeepSeekLive2D\DeepSeek）
npm run prepare:model

# 若模型目录在其它位置，用环境变量指定：
$env:LIVE2D_SOURCE = "D:\path\to\DeepSeek"
npm run prepare:model
```

`prepare:model` 会把模型资源复制到 `assets/model/`，并生成：
- 完整贴图（原始分辨率，显存占用高，适合关闭低占用模式时使用）；
- **低占用贴图** `assets/model/*.low/`（最长边 ≤2048px）与 `大肥鱼.model3.low.json`，供设置里的「低占用模式」使用；
- 托盘图标（`assets/icon.*`）与渲染层清单 `src/renderer/pet/model-manifest.json`。

> 建议在升级后重新运行一次 `npm run prepare:model`，以生成低占用贴图变体（旧版生成的 `assets/model/` 里没有 `.low` 文件）。
> 模型资源较大（约 60 MB）。

### 4. 启动

> ⚠️ **请务必在正常的桌面环境里启动，不要在沙箱 / 非交互环境里启动。**
>
> 如果从 AI 助手、远程终端、服务进程或其它沙箱 / 非交互环境里拉起桌宠（尤其是带 `--no-sandbox` 参数），Windows 会**拒绝创建系统托盘图标**，日志会报 `Unable to create status tray icon`。这是 Windows 的系统限制，**无法靠代码解决**。请在**桌面**里双击 `start.bat` 启动。

- **双击 `start.bat`**（最简单，会自动构建并启动），或：
- 命令行：`npm start`

启动后桌宠会出现在屏幕右下角。托盘图标可显示/隐藏、打开设置、锁定、退出。

## 常见问题

- **Windows 弹出「Windows 已保护你的电脑」**：npm 下载的 Electron 二进制带「来源标记」（Mark of the Web）。`start.bat` 已自动 `Unblock` 解除该标记；若仍出现，手动执行一次：
  ```powershell
  Get-ChildItem -Recurse node_modules\electron\dist -File | Unblock-File
  ```
- **Windows 弹出「无法验证发布者」/「未经验证的发布者」**：Electron 开发版二进制**未签名**，Windows 对未签名的 exe 都会这样提示，属正常现象，点「运行 / 是」即可。`Unblock-File` **解除不了**这个提示（它只处理来源标记）；要彻底消除必须做代码签名，开发版没有，无需处理。
- **启动后没窗口**：多半是 `ELECTRON_RUN_AS_NODE=1` 导致 Electron 以纯 Node 模式运行（该变量会让 electron.exe 当 node 用、直接退出）。`start.bat` 已自动清除它；只有**直接运行 `electron.exe`** 或从继承该变量的环境（如某些 AI/终端）启动时才会复现，请一律改用 `start.bat` 启动。
- **双击 start.bat 没反应（或一闪而过）**：项目被放进了「低完整性」目录（例如 AI 助手的沙箱工作区 `default-workspace`），Electron 以低权限运行、无法写入 `%APPDATA%`，启动即崩溃（退出码 `0x80000003`）。`start.bat` 已内置检测与修复；若直接运行 `electron.exe` 仍失败，执行 `icacls . /setintegritylevel "(OI)(CI)M" /C /Q`，或把项目移到普通目录再启动。
- **提示「模型源未找到」**：未下载模型，或 `LIVE2D_SOURCE` 路径不对，见「准备模型资源」。
- **桌宠空白、看不到角色**：模型未生成，请运行 `npm run prepare:model`。
- **托盘图标看不到**：分三种情况排查——
  1. 先点任务栏的「^」展开溢出区（Windows 会把新图标收进溢出区）。
  2. 若图标是**空白**的，说明 `assets/icon.png` 未生成，运行 `npm run prepare:model` 即可。
  3. 若在**沙箱 / 非交互环境**里启动（例如由 AI 助手、远程终端、服务进程拉起，或带 `--no-sandbox` 启动），Windows 会拒绝创建托盘图标，日志会出现 `Unable to create status tray icon`。这是系统限制，无法靠代码解决——请改在桌面正常**双击 `start.bat`** 启动。
- **Electron 下载慢/失败**：`ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm install` 跳过（Electron 已预置在依赖中）。
- **依赖缺失报错（cannot find module）**：未运行 `npm install`。
- **内存占用高 / 电脑卡顿**：模型原始贴图分辨率很高（最高 8192×8192，解压后约 592 MB 显存），默认会使用完整贴图。可在设置 →「系统」里打开**低占用模式**：改用降采样贴图（约 64 MB）并在静止时降到 30fps，实测渲染进程内存可从约 1 GB 降到约 330 MB。打开后如提示需要低清贴图，请重新运行一次 `npm run prepare:model`。

## 项目结构

```
deepseek-whale-pet/
├─ src/
│  ├─ main/               # 主进程（CommonJS）
│  │  ├─ main.cjs         #   入口：窗口/托盘/IPC/拖拽/光标轮询/层级
│  │  ├─ layout.cjs       #   窗口几何（纯函数）
│  │  ├─ win32.cjs        #   Win32 原生层级/光标/点击穿透（koffi）
│  │  ├─ protocol.cjs     #   pet:// 自定义协议
│  │  └─ settings-store.cjs  # 设置持久化
│  ├─ preload/            # 预加载脚本（contextBridge 暴露 IPC）
│  ├─ renderer/
│  │  ├─ pet/             # 桌宠渲染层
│  │  │  ├─ core/model.js #   Live2D 加载、适配、表情/手势/命中蒙版
│  │  │  ├─ behaviors/    #   待机、反应、光标跟随
│  │  │  ├─ ui/           #   侧栏、气泡
│  │  │  └─ model-manifest.json
│  │  └─ settings/        # 设置窗口渲染层
│  └─ shared/settings.cjs # 默认设置、主题、文案
├─ resources/vendor/      # Live2D Cubism Core 运行时（官方，可再分发）
├─ docs/licenses/         # 模型/PSD 使用规范与署名
├─ scripts/               # prepare-model / build / check
└─ test/                  # 单元测试
```

## 如何扩展

- **加点击反应**：编辑 `src/renderer/pet/behaviors/reactions.js`，往 `reactions` 数组 push 一项：
  ```js
  { weight: 2, expression: '爱心眼', text: '♡', holdMs: 1500 }
  ```
- **加待机动作**：在 `src/shared/settings.cjs` 的 `IDLE_ACTIONS` 加一项（`type` 为 motion/gesture/expression），并在 `src/renderer/pet/behaviors/behavior.js` 的 `ACTION_TYPES` 加对应映射；手势用 `model.setGesture(name, true/false)`。
- **加侧栏按钮**：在 `src/renderer/pet/index.html` 的 `#sidebar` 加 `<button data-action="...">`，并在 `main.js` 的 `handleAction()` 加分支。
- **加设置项**：在 `src/shared/settings.cjs` 加字段 → 设置窗口加控件 → `settings-store.cjs` 的 `normalize()` 加 clamp（如需）→ `main.cjs` 加即时生效逻辑（如需）；若该设置要支持「偏好导入/导出」，还需在 `settings-store.cjs` 的 `validateConfigValue()` 加对应校验。
- **加主题**：在 `src/shared/settings.cjs` 的 `THEMES` 里加一套（含 `settings` 与 `sidebar` 两套 CSS 变量）。

## 模型与许可（重要）

角色模型 **DeepSeek-chan（大肥鱼）** 为**免费配布**模型：

- **模型**：DeepSeek-chan（大肥鱼）
- **原画及拆分**：神宫凉子
- **Live2D 建模**：霓虹猫_NeonNeko

**允许**：个人使用、直播/视频内容创作、参数调整、个人二次创作。

**禁止**：二次销售、擅自重新分发完整模型或 PSD、冒充原作者、虚假来源宣传。

完整规范见 [`docs/licenses/live2d-model-notice.txt`](docs/licenses/live2d-model-notice.txt) 与
[`docs/licenses/psd-notice.txt`](docs/licenses/psd-notice.txt)。

> ⚠️ 因此本仓库**不包含**模型文件（.moc3 / 纹理 / 表情 / 动作）与图标，它们由
> [`scripts/prepare-model.mjs`](scripts/prepare-model.mjs) 从你本地已有的模型源生成，仅用于本地运行。

### 第三方组件许可

- **Live2D Cubism Core**（`resources/vendor/live2dcubismcore.min.js`）：© Live2D Inc.，作为可再分发代码分发，头部许可注释已保留。
- **pixi-live2d-display-lipsyncpatch**（MIT）、**PixiJS**（MIT）、**Electron**（MIT）、**koffi**（MIT）、**esbuild**（MIT）、**sharp**（Apache-2.0）。

## 开发

```powershell
npm run lint          # 检查资源/结构完整性
npm test              # 单元测试
npm run dev           # 构建 + 启动（带 sourcemap）
```

## 已知限制

- 仅支持 Windows；其它平台会优雅降级为普通窗口。
- 桌宠主窗口不抢焦点，不会打断键盘输入。
- 默认显示半身；「显示范围」滑块可在 0%～100% 之间切换全身 ↔ 半身。
- 「最底部」会沉到所有窗口之下，可能被其它窗口完全遮挡；如需交互请切回「最顶部」或「普通层级」。
- 关闭「低占用模式」（默认）时使用完整分辨率贴图，显存占用较高（约 592 MB）；开启后使用降采样贴图（约 64 MB）并在静止时降至 30fps，但放大查看时贴图清晰度略低于完整版。
- 低占用贴图由 `npm run prepare:model` 生成，仓库不包含模型与贴图；从旧版本升级后需重新运行一次以生成 `.low` 贴图变体。
