# Tideland · 潮汐桌面

[**Open the interactive desktop**](https://loaff123.github.io/Tideland-NestedOS/) · [English guide](docs/Guide.md) · [简体中文](#简体中文) · [中文指南](docs/使用指南.md)

The helicopter on the fourth desktop lands on pad B when its controller gets a turn every 33 ms. Cut the grant three levels above it during flight and the controller can miss enough updates to crash. Play back a saved flight under the same constraint and it still follows the recorded commands.

Tideland is a desktop simulator with editable kernels, virtual files, a small register machine, live charts and a WebGL 2 flight scene. The root is level one. **New system** on the current taskbar adds a child. Use the same button on the parent to add a sibling. Switch between English and Simplified Chinese at the right of the root taskbar.

## Try it in a desktop browser

Open the preview in [English](https://loaff123.github.io/Tideland-NestedOS/?lang=en) or [简体中文](https://loaff123.github.io/Tideland-NestedOS/?lang=zh). The English example is `/Demo/sample-en.sheet`. Switching languages leaves open documents and cell values intact.

- Double-click **Sheets** on the root desktop. Create two successive children. Open **Charts** on level three and connect to A1:D4 with A as labels and D as values. Project to **outer**. Change B2 from 24 to 37 in the root workbook. D2 and the first bar should both change from 144 to 222. Switch to a line chart through the projection.
- Create level four. Open **Flight**, project to **outer**, maximize and press play for the 15-second recorded flight. For a landing, open **Rehearsal**, leave wind and heading at 0 and fault at −1, then click **Fly**.
- Pause a desktop from its parent, select **Snapshot**, then open **Systems** in the parent. A fork runs independently. Restoring a chart keeps the cached values until you reconnect it to the current root workbook.

The preview runs the same scheduler and scene code from static assets under the repository path. It needs WebGL 2 for flight and IndexedDB for persistence. The embedded Chromium browser, separate data directories, window sizing and background execution controls are Windows features. An ordinary browser may throttle a hidden tab. Save a snapshot on the root before closing to keep a branch. Export important snapshots to a file.

## Run on Windows

Use Node.js and npm. Tested with Node 22.19.0, npm 10.9.3 and Electron 45.2.1. Download the source, extract it and double-click **Start.cmd**, or open PowerShell in the extracted folder.

~~~powershell
npm.cmd ci
npm.cmd start
npm.cmd test
~~~

The first installation and Electron runtime download require a connection. After installation the desktop, sample data, local apps and graphics work offline. Only browsing external sites requires network access. No build step or local server is needed. For an isolated profile, use a new directory.

~~~powershell
npm.cmd start -- --data-dir "$env:TEMP\tideland-$([guid]::NewGuid())" --width 1600 --height 960
~~~

[automation.json](automation.json) specifies the optional local debugging connection, window title and virtual paths. In the desktop renderer, await `window.bench.ready()` and `window.bench.inspect()`. Call `window.bench.reset()` only in a disposable profile. It clears this simulator's virtual disk and desktop state for that profile.

## What runs where

[Guest files](src/guests.js) and [kernel and compiler sources](src/programs.js) run on the [VM](src/vm.js) through a [shared scheduler](src/machine.js). Edit a child kernel in its parent and restart just that child. The [guide](docs/Guide.md) includes the A/B experiment, new system calls, compiler bootstrap and message examples. The [tests](tests) exercise 60-step scheduling comparisons, four-level state recovery and timed flight interventions.

This is a software model. It uses logical instruction costs and estimated quotas. Host services handle control layout, DOM event targeting, parts of file and window operations, and the numerical solver. The guest programs determine scheduling, system call policy, message-driven application behaviour, flight timing and flight controls. The implementation does not virtualize every host operation. See the [verification report](验收记录.md) and [credits](NOTICE.md).

## 简体中文

[**打开在线桌面**](https://loaff123.github.io/Tideland-NestedOS/) · [操作与编程指南](docs/使用指南.md) · [验收记录](验收记录.md)

第四层飞控每约 33 毫秒获得一次控制机会时，24 号直升机可以降落到 B 坪。飞行途中压低根系统的拨付上限，控制间隔会拉长，飞机可能坠毁。把同一段已录制的飞行交给低预算系统回放，落点仍由记录里的输入决定。

根桌面算第一层。在当前任务栏点「新建子系统」进入下一层，回到父层再点一次可创建兄弟实例。网页预览默认英文，Windows 默认中文。根任务栏右侧的 **中文 / EN** 可以随时切换。示例数据分别保存在 `/Demo/sample.sheet` 和 `/Demo/sample-en.sheet`，切换语言会保留已打开的工作簿原文。

1. 根桌面双击「电子表格」。第三层打开「图表工作台」，选 A1:D4、标签 A、数值 D，连接后投送到 outer。把根表 B2 的 24 改为 37，D2 和第一根柱子都应从 144 变为 222。通过投送窗口切换折线图。
2. 第四层打开「飞行剧场」，投送到根桌面并最大化。播放默认演出，或打开「飞行排演」，用风速 0、航向 0、故障 −1 尝试着陆。也可以把根目录 /Demo 的 24.scene 拖进第四层的 /Documents 再双击打开。
3. 从父层暂停、单步并创建快照。在父层「系统树」中恢复或分叉。恢复后图表先保留缓存，重新连接才会读取当前根工作簿。退出前请在根层给需要保留的分支拍快照，重要快照可另行导出。

Windows 解压后双击 **Start.cmd**，也可以按上方 PowerShell 命令执行。初次安装需要联网。装好后，除根桌面访问外部网站外，应用资源均可离线使用。网页预览共用调度、图表、快照和飞行核心，内嵌外部网页、独立数据目录、客户区参数和防遮挡节流配置仅 Windows 版提供。

内核、编译器、窗口管理和应用程序都可在虚拟文件系统中查看或修改。控件布局、系统服务和物理计算仍有宿主代码参与，资源计数是模拟器的逻辑单位。具体边界与未完全满足的项目见验收记录。
