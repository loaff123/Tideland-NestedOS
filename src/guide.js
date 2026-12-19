// The in-app reader and the two text guides share examples and section order.
const sections = [
  ['h2', '潮汐桌面 · 从根桌面到第四层', 'Tideland · From the root to level four'],
  [
    'p',
    '根任务栏右侧的 EN / 中文 可以切换语言。把根桌面 outer 算作第一层。在任务栏点「新建子系统」，再在新桌面的任务栏重复两次。每次都看右下角的实例编号。回到根任务栏再点一次，会新建一个同级分支。编号按创建顺序递增，层数由父子关系决定。',
    'Switch languages on the right of the root taskbar. Count outer as level one. Click New system on its taskbar, then repeat on the two new desktops. Check the ID at the right of each taskbar. Use the root taskbar again to start a sibling. IDs count creations, while depth follows the parent chain.',
  ],
  [
    'p',
    '双击图标打开应用，也可以从开始菜单搜索。拖动标题栏到左、右边缘贴靠，到顶部最大化。双击标题栏还原。拖边框改变大小。点任务栏上的运行项收起或唤回窗口。在父层的系统树里点实例名称，可找回被遮住的桌面。',
    'Double-click an icon or search in Start. Drag the title bar to a side to snap, or to the top to maximize. Double-click it to restore. Drag a border to resize. A taskbar button hides or recalls its window. Select a child by name in its parent’s system tree to bring it forward.',
  ],
  [
    'p',
    '设置可改名称、壁纸、强调色和缩放。根桌面的小组件提供日历、倒计时、秒表、便笺和剪贴板历史。便笺要点保存。倒计时到期会写入通知中心，免打扰只隐藏弹出的通知。Windows 版在浏览器中输入网址后按回车。外站使用隔离的 Chromium 会话，加载和站内操作受网络及网站限制。网页预览没有内嵌浏览器。',
    'Settings control name, wallpaper, accent and scale. Root widgets include a calendar, timer, stopwatch, notes and clipboard history. Save your note after editing. Timer alerts go to notifications even when Do Not Disturb hides popups. On Windows, type a URL and press Enter in the browser. External sites run in a separate Chromium session, subject to site and network policies. The web preview omits the embedded browser.',
  ],

  ['h3', '让第三层图表跟随表格', 'Connect a level-three chart'],
  [
    'p',
    '1. 在根文件管理器打开 /Demo/sample.sheet，选 E2，输入 =SUM(D2:D4) 并回车。结果为 312。拖选区域，Ctrl+C 复制计算结果，Ctrl+V 粘贴，Ctrl+Z / Ctrl+Y 撤销或重做，Ctrl+S 保存。单表范围为 A1:Z100。公式支持四则运算、括号、单元格和 SUM 区域求和。#DIV/0!、#REF! 和 #CYCLE! 分别表示除零、无效引用和循环依赖。',
    '1. Open /Demo/sample-en.sheet in the root file manager. Enter =SUM(D2:D4) in E2 and press Enter. Expect 312. Drag to select cells. Ctrl+C copies calculated values, Ctrl+V pastes, Ctrl+Z / Ctrl+Y undo and redo, and Ctrl+S saves. A sheet spans A1:Z100. Formulas support arithmetic, parentheses, cell references and SUM over a range. #DIV/0!, #REF! and #CYCLE! flag division by zero, invalid references and cycles.',
  ],
  [
    'p',
    '2. 在第三层打开图表工作台，选已打开的工作簿，区域 A1:D4、标签 A、数值 D。首行作表头。点连接，再点投送并选 outer。把根表 B2 从 24 改为 30。D2 从 144 变为 180，E2 为 348。两个视图都会更新，无需保存。试着在投送窗口切成折线图，或把数值列改为 B,D 后重新连接。',
    '2. Open Charts at level three. Choose the open workbook, range A1:D4, labels A and values D. Row one supplies the headers. Connect and project to outer. Change root cell B2 from 24 to 30. D2 goes from 144 to 180 and E2 becomes 348. Both views update before saving. Switch the projection to a line chart, or enter B,D for two series and reconnect.',
  ],
  [
    'p',
    '3. 暂停第二层后继续改表。根系统暂存已重算的完整选区版本，继续后由接收进程按序转交图表进程。更换区域或重新打开工作簿后要重新连接。断开保留最后的数据。工作簿是 JSON 文本，cells 存原值或公式，styles 存格式。',
    '3. Pause level two and keep editing. The root queues complete recalculated ranges. On resume, the receiver forwards versions to the chart in order. Reconnect after changing the range or reopening a workbook. Disconnect keeps the last data. Workbooks are JSON text. The cells map stores raw values or formulas and styles stores formatting.',
  ],
  [
    'code',
    '{"format":"tideland.sheet/1","cells":{"A1":"Item","B1":"Qty","A2":"Lens","B2":"=2*6"},"styles":{"B2":"bold"}}',
  ],

  ['h3', '文件副本与投送', 'File copies and projections'],
  [
    'p',
    '在第四层打开文件管理器，进入 /Documents。把它与根文件管理器错开放置。从根目录 /Demo 拖动 24.scene 到第四层高亮的文件列表。遇到同名文件可取消。双击副本打开，投送到 outer，双击投送标题栏最大化。投送传递显示副本和输入消息，原程序仍在第四层运行。同一来源只保留一个投送，关闭投送不结束源应用。',
    'Open /Documents at level four and arrange it beside the root file manager. Drag 24.scene from the root’s /Demo into the highlighted file list. Cancel if a name conflicts. Double-click the copy, project to outer and double-click the projected title bar. Projections carry display copies and return input messages. The app runs at level four. Each source has one projection. Closing that view leaves the source running.',
  ],
  [
    'p',
    'Ctrl 单击可多选文件。在同一系统里用剪切和粘贴移动文件。删除后可在回收站选中并还原。跨系统用拖放复制，修改副本不会更新原件。导入和导出适用于本项目的文本文件。',
    'Ctrl-click to select several files. Use Cut and Paste to move files within a system. Restore deleted files from Trash. Dragging between systems makes independent copies. Import and Export work with the project’s text files.',
  ],

  ['h3', '暂停、恢复与分叉', 'Pause, restore and fork'],
  [
    'p',
    '用子系统窗口标题栏上的按钮暂停该实例，再点单步。每次推进一个 1/30 秒基础步，虚拟时长乘以祖先和本层的速率。单独暂停的后代仍会停住。继续不会补算暂停期间的现实时间。只挂起一个进程时，本层时钟继续。重启会重读内核，保留文件和树结构，清掉原运行状态。',
    'Pause a child using the controls on the child window’s outer title bar, then step once. One base step is 1/30 second, multiplied by rates along the chain. Descendants paused separately stay paused. Resume skips elapsed wall time. Suspending just one process leaves its clock domain running. Restart reloads the kernel and resets execution while keeping the tree and files.',
  ],
  [
    'p',
    '在父层点快照，等写入 /Snapshots。系统树中「恢复」替换对应子树，「分叉」分配新编号并重映射内部窗口关系。用播放中的窗口做实验，暂停 → 快照 → 单步数次 → 恢复，比较画面时刻和进程位置。快照含进程、待处理工作、消息、时钟、虚拟盘和应用状态。范围外的投送仍指向原来源。根工作簿不随快照回退，图表要重新连接才能取得当前选区。',
    'Take a snapshot from the parent and wait for the file in /Snapshots. Restore replaces the selected subtree. Fork assigns new IDs and rebinds internal windows. During playback, pause, save a snapshot, step a few times and restore. Compare frame time and process positions. The snapshot includes processes, pending work, messages, clocks, virtual files and app state. Outside projections stay with the original source. The root workbook keeps its current values. Reconnect a chart for a fresh range.',
  ],
  [
    'p',
    '根盘和设置保存在当前应用数据目录或浏览器站点存储里。关闭桌面前，先在根层为要保留的分支拍快照。可在系统树导出 .snap，重新启动后把它导入父层 /Snapshots 再恢复。编号冲突时用分叉。导出文件也含子树的私人文本，只分享你检查过的副本。',
    'The root disk and settings use the current app profile or browser site storage. Before closing, take a root-level snapshot of each branch you want to keep. Export a .snap from the tree, then import it to the parent’s /Snapshots after relaunch and restore. Fork if IDs conflict. Exports include private text from the subtree. Review them before sharing.',
  ],

  ['h3', '改一次调度，比较两个实例', 'Change one scheduler and compare two children'],
  [
    'p',
    '在同一父层创建两个空闲实例，打开系统树。分别暂停，每个只点一次「运行 A/B」。它将本层每步预算设为 1550，启动两份 /Demo/spin.td。各单步 20 次，记下 A、B 计数、程序位置 PC、内核累计的增量和剩余额度。初始轮转位置可能稍有不同。',
    'Create two idle siblings. In Systems, pause each one, then click Run A/B once per child. This sets its budget to 1,550 per step and starts two copies of /Demo/spin.td. Step each child 20 times. Compare A and B counts, program counters (PC), the increase in kernel work and the remaining grant. The initial rotation position can vary.',
  ],
  [
    'p',
    '只点第一个实例的「内核」。父层编辑器打开 /System/inner-1.kernel，编号随实例变化。保留 set slice 480，在 normal: 前启用下方三行，保存并重启该实例。再次暂停、运行 A/B、单步 20 次。A 每轮的上限降至 48，B 应显著领先。同级实例的内核保持原样。若出现内核错误，从父层修正该文件后重启。',
    'Choose Kernel on the first child only. The parent editor opens /System/inner-1.kernel with that child’s ID. Keep set slice 480 and uncomment the following three lines before normal:. Save and restart the edited child. Pause it, run A/B and step 20 more times. A now gets at most 48 units per turn. B should pull ahead. The sibling keeps its kernel. Repair a broken kernel in its parent and restart.',
  ],
  ['code', 'eq hot $name A\nunless $hot normal\nset slice 48'],

  ['h3', '编写 Tide 程序', 'Write a Tide program'],
  [
    'p',
    '在子系统打开编辑器，点新建，路径写 /Documents/count.td。粘贴、保存再运行。下面的程序输出 55，在虚拟时间等待半秒后写文件并画圆。把 11 改为 21，应得到 210。',
    'In a child editor choose New and set the path to /Documents/count.td. Paste, save and run. This program prints 55, waits half a virtual second, writes a file and draws a circle. Change 11 to 21 to get 210.',
  ],
  [
    'code',
    'set i 1\nset total 0\nagain:\nadd total $total $i\nadd i $i 1\nlt more $i 11\nif $more again\nprint $total\nsys ok wait 0.5\nsys written write /Documents/count.txt $total\nsys shown display circle $total\nhalt',
  ],
  [
    'p',
    '每行一条指令，空格分词，# 开头的行是注释。寄存器写入用名称，读取加 $。带空格的文本用双引号。数字、true、false、null 可直接写。标签独占一行并以冒号结尾。算术有 add、sub、mul、div、mod，拼接用 cat，比较用 eq、lt、gt，跳转用 if、unless、jmp。calc 表达式的运算符和括号两边要留空格。get 读字段，put 修改记录。',
    'Use one space-separated instruction per line. Start comment lines with #. Write a register by name and read it with $. Double-quote text with spaces. Numbers, true, false and null are literals. Put each label on a separate line ending in a colon. Compute with add, sub, mul, div or mod. Join text with cat, compare with eq, lt or gt and branch with if, unless or jmp. Space out operators and parentheses in calc. Read fields with get and change records with put.',
  ],
  [
    'p',
    'sys 后面依次写结果寄存器、服务名和参数。时间单位是秒。消息按值复制，收件人必须是本系统存活的进程。recv 在空队列上等待。先运行 /Demo/receive.td，把它输出的 PID 填到 /Demo/send.td 的 set dest 行，保存并运行发送程序。也可用下面的代码给自己发一条消息。',
    'After sys write the destination register, service and arguments. Time is in seconds. Messages copy values to live local process IDs. recv waits on an empty queue. Run /Demo/receive.td, put the printed PID in the set dest line of /Demo/send.td, save and run the sender. This example sends to itself.',
  ],
  [
    'code',
    'sys t time\nsys pid self\nsys sent send $pid "hello tide"\nsys message recv\nprint $message\nsys names list /Demo\nsys text read /Demo/sum.td\nsys job start /Demo/spin.td\nsys ok end $job\nhalt',
  ],
  [
    'p',
    'write 接收绝对路径与内容。remove 删除指定路径，绕过回收站。display 提交图形。sensor 和 control 供排演飞控使用。程序只能通过当前内核提供的服务操作本层资源。给父盘的内核末尾追加下段后保存、重启，在子程序里运行 sys n twice 42 和 print $n，输出应为 84。',
    'write takes an absolute path and content. remove deletes a path directly, bypassing Trash. display submits graphics. The flight controller uses sensor and control. A program reaches local resources through kernel services. Append these lines to the kernel in the parent, save and restart. Run sys n twice 42 and print $n on separate lines in a child program to see 84.',
  ],
  ['code', 'sys.twice:\nmul result $a 2\nret $result'],
  [
    'p',
    '内核的 sys.send 与 sys.write 也可以改。要只改正文为 probe 的消息，在 enqueue 前插入下面四行。修改文件行为时可在 store 前按 $a 判断路径，再用 cat 改 $b。避免改写系统程序本身。',
    'You can change sys.send and sys.write too. Insert these four lines before enqueue to alter only messages whose content is probe. For file writes, check the path in $a before store and use cat to change $b. Limit the change to a test path to protect system files.',
  ],
  ['code', 'eq probe $b probe\nunless $probe normalSend\ncat b delivered- $b\nnormalSend:'],

  ['h3', '自举编译器与窗口管理', 'Bootstrap the compiler and change input rules'],
  [
    'p',
    '打开本层 /System/compiler.td。在 emit $tokens 前插入 alias tokens plus add，点「自举编译器」。现用编译器先编译新源码，新版本再编译自身。新建另一份 .td，输入以下两行，保存并运行。新指令 plus 应输出 42。',
    'Open /System/compiler.td locally. Insert alias tokens plus add before emit $tokens and choose Bootstrap. The installed compiler builds the edited source, which then compiles itself. Create another .td file, save these two lines and run it. The new plus instruction should give 42.',
  ],
  ['code', 'plus answer 31 11\nprint $answer'],
  [
    'p',
    '先保存一份快照。在 /System/window.td 的 get role $hit role 后插入下面两行，保存并从父层重启。桌面双击将失效，任务栏文件按钮仍可打开编辑器修复。试把 /System/files.td 的 ascending 换成 descending，或将 /System/charts.td 的 set factor 1 改为 set factor 2。保存并重新打开对应应用，观察排序或重新连接后的数值。',
    'Take a snapshot first. Insert these lines after get role $hit role in /System/window.td. Save and restart from the parent. Desktop double-clicks will stop opening apps. Use the pinned file manager to undo the edit. Try replacing ascending with descending in /System/files.td, or changing set factor 1 to set factor 2 in /System/charts.td. Save and reopen the app to inspect the sort order or reconnect and compare chart values.',
  ],
  ['code', 'eq block $role desktop-icon\nif $block loop'],

  ['h3', '读懂预算和边界', 'Read the resource counters'],
  [
    'p',
    '进程管理器显示本步拨付、支出、内核开销、余额及各进程未付工作。根层默认每步 16000 单位。承载进程的工作包含子内核和后代工作，不能再加总一次。进程上限和祖先拨付限制同一份预算。调快时钟不会增加预算。',
    'The process manager shows the current grant, usage, kernel work, balance and unfinished work per process. The root starts with 16,000 units per step. A carrier already includes its child kernel and descendants. Avoid counting them twice. Process limits and ancestor grants cap the same pool. A faster clock adds no budget.',
  ],
  [
    'p',
    '普通指令起价 1，字符串和对象参数每满 96 个估算字节增加 1。读取、编译、表格重算、图表提交及飞行采样另按数据量计费。未付完的指令保留剩余成本。内存与磁盘在祖先链上共享，字符串按每个 UTF-16 码元 2 字节估算，图形按资源规模预留。单进程消息最多 2048 条。超限时查看通知和进程错误，关闭不用的视图或释放文件。',
    'An ordinary instruction starts at one unit, plus one per full 96 estimated bytes of a string or object argument. Reads, compilation, recalculation, chart submissions and flight samples add size-based costs. Unfinished instructions carry their remaining cost forward. Memory and storage share ancestor limits. Strings count two bytes per UTF-16 code unit and graphics reserve space by resource size. Each process queues up to 2,048 messages. Check notifications and process errors, then close views or release files to free capacity.',
  ],
  [
    'p',
    '这些读数描述模拟机。宿主提供虚拟机指令、原始事件到控件矩形的转换、窗口与应用服务、公式与飞行计算设备、实际绘制和网页执行。子程序负责调用顺序及规则。编译和部分应用计算先在宿主完成，再按逻辑成本扣费。实际绘制、网页执行及宿主内存不在计量范围内。快照不保存外部网页、宿主图形句柄或真实鼠标按钮状态。',
    'These figures describe the simulator. The host implements VM primitives, conversion of raw input into control rectangles, window and app services, formula and flight calculations, drawing and web execution. Guest programs choose rules and service calls. Compilation and some app calculations run on the host before their logical costs are charged. Physical rendering, web execution and host RAM are outside the counters. Snapshots exclude web pages, graphics handles and physical mouse-button state.',
  ],
]

function render(language, markdown = false) {
  return sections
    .map(([kind, zh, en]) => {
      const text = language === 'en' ? (en ?? zh) : zh
      if (markdown) {
        if (kind === 'code') return '~~~\n' + text + '\n~~~'
        return (kind === 'h2' ? '# ' : kind === 'h3' ? '## ' : '') + text
      }
      const safe = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      if (kind === 'code') return '<pre><code>' + safe + '</code></pre>'
      return '<' + kind + '>' + safe + '</' + kind + '>'
    })
    .join('\n\n')
}

export const guide = render('zh')
export const guideEN = render('en')
export const guideMarkdown = (language) => render(language, true) + '\n'
