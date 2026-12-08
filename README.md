# 🧪 Gaussian Copilot

Gaussian 工作流增强扩展：在 VS Code 中完成 `.gjf` 提交、`.log/.out/.xyz` 可视化、批量操作与作业跟踪。

![Gaussian Copilot overview](https://raw.githubusercontent.com/cfx2020/Gaussian-Copilot/main/image/PixPin_2026-04-01_00-55-39.jpg)

## Why Gaussian Copilot

把“写输入文件 → 提交计算 → 看结果 → 回溯批次”放在一个编辑器里完成，减少命令行和文件管理的来回切换。

## ✨ Features

### 1) 一键提交与可视化
- 编辑器右上角：
  - 打开 `.gjf` 时显示 **提交此gjf**
  - 打开 `.log/.out/.xyz` 时显示 **可视化此log/out/xyz**

### 2) 文件列表批量操作
- 在资源管理器中多选文件后右键：
  - **Gaussian Copilot: 提交选中gjf文件**
  - **Gaussian Copilot: 可视化选中log/out/xyz文件**

### 3) Gaussian 输出可视化
- 结构帧浏览与 3D 交互
- `.xyz` 单结构与多帧轨迹浏览；comment 行包含 `Energy = ...` 时显示能量曲线并支持点选联动
- 频率模式与振动播放
- 能量变化曲线（支持点选联动）
- Overview / Thermo / Next 分区信息面板
- 终止状态解析：区分正常结束、报错结束与运行中，并在工具栏/状态区展示
- 右侧面板与工具栏样式优化：更清晰的 glass 风格、按钮对比度与状态提示
![Gaussian output visualization](https://raw.githubusercontent.com/cfx2020/Gaussian-Copilot/main/image/PixPin_2026-04-01_00-56-39.jpg)

#### Next 面板后续任务
- 分区式后续输入生成：
  - `TS 过渡态搜索`
  - `Sol 溶剂化`
  - `继续优化`
  - `IRC 路径验证`
- `TS 前后中间体` 直接集成在 TS 区块中，可预览前/后位移并一次生成两个 `OPT+FREQ` 输入
- 支持 `从当前帧继续优化`：
  - 默认输出为原文件名后加 `1`（如 `foo1.gjf`）
  - 优先继承同目录同名 `.gjf` 的原始 route，适用于 TS / fix / opt 等任务中途续跑
- 支持 `从当前帧进行Sol溶剂化` 与 `read` 方法分开选择
- 选择「添加自定义溶剂」，输入 Generic 参数并命名，即可在后续计算中从下拉框复用
![Next panel workflows](https://raw.githubusercontent.com/cfx2020/Gaussian-Copilot/main/image/PixPin_2026-04-14_13-45-57.jpg)

### 4) 作业时间线与状态跟踪
- 按时间批次分组显示提交记录
- 自动识别 PBS 队列中该用户的作业，包括在终端通过 `fast`、`gsub` 等命令提交以及安装插件前提交的作业
- 状态显示：排队中 / 运行中 / 已完成 / 失败 / 已取消
- 失败作业可显示原因摘要（如 L9999、SCF 不收敛等）
- 支持杀作业、重新提交选中 `.gjf`、删除单条、清理已结束作业
![Job dashboard timeline](https://raw.githubusercontent.com/cfx2020/Gaussian-Copilot/main/image/PixPin_2026-04-01_00-58-56.jpg)

### 5) 作业结果快速定位
- 单击作业项即可跳转对应 `.log/.out`
- 作业右键可直接“可视化对应log/out”
- 作业右键支持“可视化选中log/out”“打开选中gjf”“下载选中log/out”
- 作业行的外部打开图标和右键菜单支持用本机程序打开 `.log/.out`，也可多选任务一起打开。
![Job result actions](https://raw.githubusercontent.com/cfx2020/Gaussian-Copilot/main/image/PixPin_2026-04-01_00-59-31.jpg)

### 6) 用本机程序打开结果
- 右键 `.log/.out/.xyz`，选择 **Gaussian Copilot: 用本机程序打开**，或点击可视化工具栏中的 **外部打开**。
- `.log/.out` 和 `.xyz` 分别记住一个本机程序，例如 GaussView 和 Avogadro 2；首次使用时选择程序，需要更换时运行 **Gaussian Copilot: 配置本机外部程序…**。
- 桌面版 VS Code 通过 Remote SSH 连接服务器时，主扩展在服务器运行，**Gaussian Copilot Local** 配套扩展在本机运行。远程文件会先复制到本机临时目录，再交给本机程序。
- 远程文件通过 VS Code 的现有连接完整读取后保存到本机；超大日志会占用相应内存。
- 本机打开的是每次点击时的文件快照，保留原文件名；外部程序中的修改不会自动写回服务器，计算继续写入的内容需要再次点击打开才能更新。

## 🚀 Quick Start

1. 安装扩展并打开你的 Gaussian 工作目录。
2. 打开设置，配置提交命令模板：

```json
{
  "gaussianCopilot.submit.runCommandTemplate": "gsub {file}"
}
```

常见命令模板：
- `gsub {file}`
- `g16 {file}`
- `bash /path/to/gsub.sh {file}`

3. 打开任意 `.gjf`，点击右上角 **提交此gjf**。
4. 在侧边栏 **Gaussian 作业看板** 中查看状态和历史批次。

## 📦 Release Notes

详见 [v0.7.0 发布说明](docs/release-notes-v0.7.0.md) 和 [CHANGELOG.md](CHANGELOG.md)。

## ⚙️ Configuration

### Submit
- `gaussianCopilot.submit.runCommandTemplate`：提交命令模板（占位符：`{file}`、`{basename}`、`{dir}`）
- `gaussianCopilot.submit.preCommands`：提交前预执行命令（与提交命令在同一 shell 中顺序执行）
- `gaussianCopilot.submit.batchDelayMs`：批量提交时两个文件之间的等待时间（毫秒）；调度器容易把快速提交的作业排到同一计算节点时可调大

### Job View
- `gaussianCopilot.jobs.autoRefreshSeconds`：作业状态自动刷新间隔（秒，`0` 表示关闭）
- `gaussianCopilot.jobs.username`：用于 `qstat -u` 的用户名；留空时自动从 `USER/LOGNAME/USERNAME` 推断

终端提交的 PBS 作业会在下次自动刷新或点击 **刷新作业状态** 后出现在看板中，无需经过插件提交。Remote SSH 下，队列查询在服务器端执行；Unix 下查询使用非交互登录 shell，并执行配置的预执行命令，以加载 PBS 的 PATH、模块等环境。

如果手动刷新失败，已有记录和状态会保留；点击通知中的 **查看日志** 可打开 Gaussian Copilot 输出，检查 `qstat` 错误及查询的用户名。请确认服务器终端中 `qstat -u <用户名>` 能列出作业；与当前登录用户不同时，设置 `gaussianCopilot.jobs.username`。

### Parser
- `gaussianCopilot.parser.maxFrames`：解析时保留的最大结构帧数

### Viewer
- `gaussianCopilot.viewer.backgroundColor`
- `gaussianCopilot.viewer.style`
- `gaussianCopilot.viewer.stickRadius`
- `gaussianCopilot.viewer.sphereScale`
- `gaussianCopilot.viewer.vibrationFps`
- `gaussianCopilot.viewer.maxDisplayedFrequencies`
- `gaussianCopilot.viewer.autoZoomOnFrameChange`

### Templates
- `gaussianCopilot.templates.custom`：自定义 `.gjf` 模板

### 本机外部程序

在桌面 VS Code 的 **本机** 扩展列表中安装并启用 `linsay.gaussian-copilot-local`。主扩展的扩展包包含此配套扩展；远程工作区仍需保留服务器上的主扩展。浏览器版 VS Code / code-server 没有本机 Node 扩展宿主，不能直接启动电脑上安装的程序。

运行 **Gaussian Copilot: 配置本机外部程序…**，分别为日志和 XYZ 选择应用。也可在本机用户设置中填写：

```json
{
  "gaussianCopilot.external.logApplication": "/Applications/GaussView.app",
  "gaussianCopilot.external.xyzApplication": "/Applications/Avogadro2.app",
  "gaussianCopilot.external.logArguments": [],
  "gaussianCopilot.external.xyzArguments": []
}
```

程序路径为本机 `.app` 或可执行文件路径。Windows 可使用 `C:\\Program Files\\...\\gview.exe`，Linux 可使用 `/opt/avogadro2/bin/avogadro2`。这些设置只读取本机用户配置，不从工作区读取，也不参与设置同步。

`logArguments` / `xyzArguments` 是逐项传入的参数数组，`{file}` 替换为本机文件路径；普通可执行文件的参数未包含 `{file}` 时，自动在末尾追加路径。macOS `.app` 通过系统的文档打开方式接收文件，附加参数通过 `--args` 传递，仅在应用新启动时生效。无需给路径额外加引号，也不要填写整段 shell 命令或 `.bat/.cmd` 脚本。

### 旧配置清理

当前仅使用 `gaussianCopilot.*` 设置。旧 `chemAssist.*` 设置不再读取；升级时请将仍需保留的提交模板、预执行命令、自定义模板等值填写到对应的 `gaussianCopilot.*` 键后删除旧键。未被源码使用的 `gaussianCopilot.pbs.queue/nodes/ppn/walltime/mem` 也已从设置中移除，资源请求由实际提交脚本或 `.gjf` 内容决定。

## 🔄 Typical Workflow

1. 用模板生成/编辑 `.gjf`
2. 单个或批量提交作业
3. 在作业栏查看时间线、调度状态与终止结果
4. 单击作业快速打开结果
5. 在可视化面板中检查几何、频率、能量曲线与终止状态
6. 在 `Next` 面板里直接生成 TS / Sol / 继续优化 / IRC 后续输入

## 📝 Notes

- 推荐在 Linux / 集群环境中使用（如 CentOS + PBS）。
- 若你在 macOS/Windows 使用 VS Code Remote SSH 连接到 Linux/PBS 服务器，扩展会在远端运行，按本地模式配置即可。
- Linux 下提交会优先使用 `bash` 并自动加载 `~/.bashrc`，可直接使用 `gsub` 这类 alias。
- 若提交命令是脚本路径且遇到 `Permission denied`，扩展会自动回退为 `bash <你的脚本命令>` 重试一次。
- 作业不在队列中时，扩展会结合单作业查询和本次提交的新输出确认“完成/失败”；队列查询失败时保留已有状态。

## Development

```bash
npm install
npm run compile
npm test
npm run package:vsix
```

按 `F5` 启动扩展开发主机。

`npm run compile` 和 `npm test` 同时覆盖主扩展与 `local-opener/` 配套扩展。开发外部打开功能时，向 VS Code 同时传入主仓库和 `local-opener/` 两个 `--extensionDevelopmentPath`。`npm run watch:local` 监听配套扩展；`npm run package:vsix` 生成两个独立 VSIX，发布脚本先发布本机配套扩展，再发布主扩展。两者的版本号需要一起更新。
