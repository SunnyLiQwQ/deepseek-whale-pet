# Deepseek Whale Pet

基于 **Electron + PixiJS + Live2D Cubism** 的 Windows 桌面宠物，角色为「大肥鱼」。
本桌宠基本由 DeepSeek V4 Pro / V4.1 Flash 制作。

## 功能

- **桌面常驻**：无边框透明窗口，不占任务栏，由系统托盘管理。
- **悬停侧栏**：鼠标移到桌宠上时淡入，移开后自动隐藏。按钮依次为 锁定 / 置顶 / 隐身 / 低占用模式 / 移至角落 / 设置 / 退出。提示文字表示点击后的操作：锁定窗口 ↔ 解除锁定、置顶窗口 ↔ 取消置顶、隐身 ↔ 取消隐身、低占用模式 ↔ 正常模式。
- **窗口行为**：显示/隐藏桌宠、透明度、锁定、窗口大小、显示范围（0%~100%，全身 ↔ 半身）、悬停侧栏开关与四向位置、右键打开设置、窗口层级（最顶部 / 普通层级 / 最底部）、移动到右下角。
- **点击反应**：左键随机表情 + 台词气泡 + 轻微挤压回弹，可在设置中多选允许的点击表情；右键打开设置。
- **动作反应**：光标跟随（眼睛与身体跟随鼠标）；待机小动作可多选（小表演 / 举手 / 狗尾巴草 / 竖手指），间隔可调，与点击表情冲突时动作优先。
- **主题**：分「主题样式」与「主题颜色」。纯色：白色（默认）/ 黑色 / 米白色 / 浅蓝色 / 淡粉色 / 淡绿色；渐变色：蓝白渐变（默认）/ 粉白渐变 / 绿白渐变 / 米色渐变。设置窗口、侧栏与气泡同步换色。切换样式会自动选中该样式的默认颜色；偏好文件只保存 theme，样式由 theme 推导。
- **低占用模式**：默认关闭。开启后使用降采样贴图（最长边 ≤2048px，显存约 592MB → 64MB），并在光标静止、无动作/表情时把渲染降到 30fps；关闭则回到完整贴图 + 60fps。可在 设置→系统设置、托盘右键菜单、侧栏电池图标 🔋 三处切换，状态实时同步并写入偏好（lowPower）。切换时模型会短暂重新加载。
- **偏好导入 / 导出**：JSON 文件（带版本号）保存或恢复偏好；严格校验、支持部分导入，不影响默认配置。旧版本配置可直接导入。
- **检查更新**：仅点击 设置→系统设置→检查更新 时才访问 GitHub Releases，平时不自动检查；发现新版本时显示版本号与 Release 更新说明，并可打开发布页；已是最新或网络失败也会给出提示。
- **确认对话框**：恢复默认、退出桌宠（设置按钮 / 托盘菜单 / 侧栏 ✕）都会先确认，默认选中「取消」；托盘菜单与侧栏的退出确认框显示在屏幕中央，设置页的确认框位于设置窗口中央。
- **设置窗口**：左侧分类导航（窗口行为 / 动作反应 / 系统设置 / 关于）+ 右侧详情，所有选项即时生效并自动持久化。「关于」页含作者 SunnyLiQwQ 与 GitHub 仓库链接（默认浏览器打开）、模型声明与第三方组件许可。
- **图标**：窗口图标使用 `assets/icon.ico`（缺失时回退 `assets/icon.png`），托盘图标使用 `assets/icon.png`；`npm run build` 会通过 resedit 替换 `electron.exe` 的图标与进程描述，任务管理器显示大肥鱼图标和 `Deepseek Whale Pet`。

## 环境要求

- Windows 10 / 11
- Node.js ≥ 22.12（含 npm）
- Git（可选，仅 clone 时需要）
- 正常交互式桌面会话

## 快速开始

> 详细步骤见 [INSTALL-HELP.md](INSTALL-HELP.md)

1. 获取代码：`git clone` 或下载 ZIP 解压。
2. 安装依赖：`npm install`。Electron 下载慢可先跳过二进制下载：PowerShell 下执行 `$env:ELECTRON_SKIP_BINARY_DOWNLOAD='1'; npm install`。
3. 准备模型（必需，一次性）：将免费配布模型目录放在默认位置 `..\DeepSeekLive2D\DeepSeek`，或设置环境变量 `LIVE2D_SOURCE`，然后运行 `npm run prepare:model`。会生成完整贴图、低占用贴图（`*.low/` 与 `*.model3.low.json`）、托盘图标与渲染清单。
4. 启动：双击 `start.bat`（推荐）或运行 `npm start`。

> 从旧版本升级后请重新运行一次 `npm run prepare:model`，以生成低占用贴图变体。

## 注意事项

- **请在正常桌面中双击 `start.bat` 启动**：从 AI 助手、远程终端、服务或沙箱环境（尤其带 `--no-sandbox`）拉起会导致 Windows 拒绝创建托盘图标。
- 不要直接双击 `electron.exe`：可能继承 `ELECTRON_RUN_AS_NODE=1` 或缺少应用路径。
- 确认 npm 会执行安装脚本：`npm config get ignore-scripts` 应为 `false`。
- ZIP 下载的文件带来源标记，如弹「Windows 已保护你的电脑」，可先执行 `Get-ChildItem -Recurse -File . | Unblock-File`。
- 「无法验证发布者」是未签名 Electron 的正常提示，点「运行 / 是」即可，`Unblock-File` 无法消除。
- 低完整性目录（如 AI 工作区的 `default-workspace`）会导致启动崩溃（0x80000003）；`start.bat` 会自动检测并恢复中完整性，也可手动 `icacls . /setintegritylevel "(OI)(CI)M" /C /Q` 或换普通目录。

## 常见问题

- **模型源未找到 / 桌宠空白**：未下载模型或 `LIVE2D_SOURCE` 路径不对，运行 `npm run prepare:model`。
- **托盘图标看不到**：先展开任务栏溢出区；图标空白则运行 `npm run prepare:model`；沙箱环境请到桌面启动。
- **内存占用高**：开启低占用模式（设置→系统设置、托盘右键、侧栏电池图标）。
- **任务管理器仍显示 Electron 图标**：`npm run build` 会自动替换 `electron.exe` 图标（重装依赖后自动重新打）。若任务管理器在补丁前已打开，请关闭后重新打开。

## 项目结构

```
deepseek-whale-pet/
├─ src/
│  ├─ main/        主进程：main / layout / win32 / protocol / settings-store / update-check / quit-confirm
│  ├─ preload/     预加载脚本（pet / settings）
│  ├─ renderer/
│  │  ├─ pet/      桌宠渲染层（core/model.js、behaviors、ui、main.js）
│  │  └─ settings/ 设置窗口（左侧分类导航）
│  └─ shared/      默认设置、主题、文案
├─ scripts/        prepare-model / build / check / patch-electron-icon
├─ resources/vendor/ Live2D Cubism Core
├─ docs/licenses/  模型许可与署名
└─ test/           单元测试
```

## 开发

```powershell
npm run lint    # 检查资源/结构完整性
npm test        # 单元测试
npm run dev     # 构建 + 启动（带 sourcemap）
npm run build   # 构建渲染层并替换 electron.exe 图标
```

## 模型与许可

模型 **DeepSeek-chan（大肥鱼）** 为**免费配布**模型：原画及拆分 神宫凉子；Live2D 建模 霓虹猫_NeonNeko。

允许个人使用、直播/视频内容创作、参数调整与个人二次创作；禁止二次销售、重新分发完整模型或 PSD、冒充原作者、虚假来源宣传。完整规范见 [`docs/licenses/live2d-model-notice.txt`](docs/licenses/live2d-model-notice.txt) 与 [`docs/licenses/psd-notice.txt`](docs/licenses/psd-notice.txt)。

仓库**不包含**模型文件（.moc3 / 贴图 / 表情 / 动作）与图标，由 [`scripts/prepare-model.mjs`](scripts/prepare-model.mjs) 从本地模型源生成，仅用于本地运行。

第三方组件：Live2D Cubism Core（© Live2D Inc.）、pixi-live2d-display-lipsyncpatch（MIT）、PixiJS（MIT）、Electron（MIT）、koffi（MIT）、esbuild（MIT）、sharp（Apache-2.0）、resedit（MIT）。

## 已知限制

- 仅支持 Windows。
- 关闭低占用模式（默认）时完整贴图显存占用较高（约 592 MB）；开启后贴图清晰度略低于完整版。
- 「最底部」可能被其它窗口完全遮挡。
- 低占用贴图需运行 `npm run prepare:model` 生成。
