# Deepseek Whale Pet

基于 Electron + PixiJS + Live2D Cubism 的 Windows 大肥鱼桌宠

> 本桌宠基本由 DeepSeek V4 Pro / V4.1 Flash 制作

## 功能

- **桌面常驻**：无边框透明窗口，不占任务栏，由系统托盘管理。
- **悬停侧栏**：锁定、置顶、隐身、性能优化、移至角落、设置、退出。
- **窗口行为**：显示 / 隐藏（隐藏时释放渲染进程与显存，再次显示时重新加载模型）、透明度、锁定、大小、显示范围、侧栏位置、窗口层级、右键设置。
- **动作反应**：光标跟随；点击随机表情、气泡与回弹；待机小动作可多选、间隔可调。
- **主题**：主题样式分纯色与渐变色，各含多种配色；设置窗口、侧栏与气泡同步换色。
- **性能优化**：设置窗口「性能优化」分类分两张卡片：上方为「开启性能优化」总开关（关闭时界面显示性能模式与最高配置，选项全部置灰，但用户预设保留在 settings.json 中；重新打开会直接恢复上次的预设并启用）；下方为预设模式（性能模式 / 低占用模式 / 自定义预设）与四项配置。性能模式全部设为最高（完整贴图 / 60fps / 60fps / 60Hz）且四项置灰，低占用模式全部设为最低（1024px / 15fps / 30fps / 15Hz）且四项置灰；选择自定义预设后可手动调整。自定义预设保存在 settings.json 的 `customPreset` 字段中：切到性能模式或低占用模式时不会被覆盖，切回自定义预设会恢复玩家之前的选择；首次使用（从未自定义过）时默认与性能模式一致。切换贴图时性能相关设置以及偏好导入、导出、恢复默认会暂时锁定（显示「正在加载贴图，请稍候…」），加载完成后自动恢复。侧栏电池图标与托盘菜单的「性能优化」同步该总开关。
- **偏好与更新**：偏好导入 / 导出（兼容旧版配置）；关于页手动检查更新。
- **确认与设置**：恢复默认、退出前确认；设置窗口为左侧分类导航（窗口行为、动作反应、性能优化、系统设置、关于）。
- **图标**：窗口、托盘与任务管理器均显示桌宠图标。

## 环境要求

- Windows 10 / 11
- Node.js ≥ 22.12（含 npm）
- Git（可选，仅 clone 时需要）
- 正常交互式桌面会话

## 快速开始

> 详细步骤见 [INSTALL-HELP.md](INSTALL-HELP.md)

1. 获取代码：`git clone` 或下载 ZIP 解压。
2. 安装依赖：`npm install`。electron@45.5.0 自身不再下载二进制，本项目通过 postinstall 脚本自动检查并调用 Electron 的安装脚本补齐 `node_modules\electron\dist\electron.exe`。如果该文件缺失，手动执行 `node node_modules\electron\install.js`（或 `npx install-electron`）；设置 `ELECTRON_SKIP_BINARY_DOWNLOAD=1` 可跳过自动下载，但之后仍需手动运行该命令。
3. 准备模型（必需，一次性）：将免费配布模型目录放在默认位置 `..\DeepSeekLive2D\DeepSeek`，或设置环境变量 `LIVE2D_SOURCE`，然后运行 `npm run prepare:model`。会生成完整贴图、低占用贴图（`*.low/` 与 `*.model3.low.json`）、均衡贴图（`*.low2048/` 与 `*.model3.low2048.json`）、托盘图标与渲染清单。
4. 启动：双击 `start.bat`（推荐）或运行 `npm start`。

> 从旧版本升级后请重新运行一次 `npm run prepare:model`，以生成低占用与均衡贴图变体。

## 注意事项

- **建议在正常桌面中双击 `start.bat` 启动**：在低完整性 / 沙箱目录、非交互会话或带 `--no-sandbox` 启动时，Windows 可能拒绝创建托盘图标；中完整性、正常交互式桌面会话下从终端启动通常可以成功。
- 不要直接双击 `electron.exe`：可能继承 `ELECTRON_RUN_AS_NODE=1` 或缺少应用路径。
- 确认 npm 允许执行安装脚本：`npm config get ignore-scripts` 应为 `false`。npm 11 还提供 `allowScripts` 白名单（安装时可能提示 esbuild / koffi 的脚本未获批准）；可用 `npm install-scripts ls` 查看，按需 `npm install-scripts approve esbuild koffi`。本项目的 esbuild / koffi 原生二进制通常已随平台包提供，无需额外批准也能运行。
- ZIP 下载的文件带来源标记，如弹「Windows 已保护你的电脑」，可先执行 `Get-ChildItem -Recurse -File . | Unblock-File`。
- 「无法验证发布者」是未签名 Electron 的正常提示，点「运行 / 是」即可，`Unblock-File` 无法消除。
- 低完整性目录（如 AI 工作区的 `default-workspace`）会导致启动崩溃（0x80000003）；`start.bat` 会自动检测并恢复中完整性，也可手动 `icacls . /setintegritylevel "(OI)(CI)M" /C /Q` 或换普通目录。
- 为避免桌宠隐藏后无法找回：隐藏桌宠时托盘图标必须显示；隐藏托盘图标时桌宠必须显示且不能开启隐身模式；开启隐身模式时托盘图标必须显示，且不能隐藏桌宠。

## 常见问题

- **模型源未找到 / 桌宠空白**：未下载模型或 `LIVE2D_SOURCE` 路径不对，运行 `npm run prepare:model`。
- **托盘图标看不到**：先展开任务栏溢出区；图标空白则运行 `npm run prepare:model`；若在低完整性 / 沙箱 / 非交互会话中启动，可能无法创建托盘，请改到正常桌面会话启动。
- **内存占用高**：开启性能优化（设置→性能优化、托盘右键、侧栏电池图标），并开启低占用模式一键设为最低，或单独调小贴图；隐藏桌宠后会释放渲染进程与贴图显存，关闭设置窗口也会释放其内存占用。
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
├─ scripts/        prepare-model / build / check / ensure-electron / patch-electron-icon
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
- 完整贴图解码后约 592 MB，2048px 贴图约 64 MB，1024px 贴图约 16 MB；贴图越小清晰度略低。
- 隐藏桌宠后再次显示需要重新加载模型，会有短暂加载时间。
- 「最底部」可能被其它窗口完全遮挡。
- 低占用 / 均衡贴图需运行 `npm run prepare:model` 生成。
