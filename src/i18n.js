import { homeEN } from './home-en.js'
import { flightEN } from './flight-en.js'
let locale = typeof window === 'undefined' || window.desktop ? 'zh' : 'en'
export const language = () => locale
const en = {
  ...homeEN,
  ...flightEN,
  潮汐桌面: 'Tideland',
  '本机保存失败 · 数据目录或磁盘空间不足':
    'Could not save locally. Check the data folder and available disk space.',
  应用不在当前系统: 'This app is not available on this desktop',
  '实例标识已使用，请分叉': 'This system ID is in use. Choose Fork to create a copy.',
  '后代标识已使用，请分叉': 'A descendant ID is in use. Choose Fork to create a copy.',
  无效实例标识: 'Invalid system ID',
  无效内核操作: 'Invalid kernel operation',
  系统调用未返回: 'System call did not return',
  程序正文: 'Program source',
  新目录: 'New folder',
  '新文件.td': 'New file.td',
  未命名: 'Untitled',
  飞行: 'Flight',
  文件管理器: 'Files',
  电子表格: 'Sheets',
  浏览器: 'Browser',
  小组件: 'Widgets',
  进程管理器: 'Processes',
  程序编辑器: 'Editor',
  系统树: 'Systems',
  子系统: 'Desktop',
  新建子系统: 'New system',
  使用指南: 'Guide',
  图表工作台: 'Charts',
  飞行剧场: 'Flight',
  通知中心: 'Notifications',
  程序输出: 'Console',
  投送: 'Project',
  桌面服务: 'Desktop',
  选区接收: 'Data receiver',
  时序: 'Timeline',
  飞行场景: 'Simulation',
  环境特效: 'Effects',
  窗口管理: 'Window manager',
  文件写入: 'Disk writer',
  网页预览: 'Web preview',
  搜索应用: 'Search apps',
  开始: 'Start',
  设置: 'Settings',
  个性化: 'Personalization',
  系统名称: 'System name',
  桌面背景: 'Wallpaper',
  海岬: 'Headland',
  暮光: 'Dusk',
  极夜: 'Polar night',
  暖阳: 'Amber',
  强调色: 'Accent',
  界面缩放: 'Scale',
  免打扰: 'Do not disturb',
  中文: '中文',
  '免打扰　开': 'Do not disturb · On',
  '免打扰　关': 'Do not disturb · Off',
  '最大化 / 还原': 'Maximize / Restore',
  最小化: 'Minimize',
  最大化: 'Maximize',
  关闭: 'Close',
  通知: 'Notifications',
  选择: 'Select',
  运行中: 'Running',
  运行: 'Run',
  暂停: 'Pause',
  继续: 'Resume',
  单步: 'Step',
  快照: 'Snapshot',
  重启: 'Restart',
  内核: 'Kernel',
  内核错误: 'Kernel error',
  运行实例: 'Running systems',
  直属实例: 'Children',
  本地快照: 'Local snapshots',
  恢复: 'Restore',
  分叉: 'Fork',
  导出: 'Export',
  停止: 'Stop',
  导入: 'Import',
  '和全部后代？': 'and all descendants?',
  取消: 'Cancel',
  确定: 'Confirm',
  已暂停: 'Paused',
  已恢复: 'Restored',
  已分叉: 'Forked',
  已停止: 'Stopped',
  及后代: 'and descendants',
  已同步: 'Saved',
  未保存: 'Unsaved',
  重新装入内核: 'Kernel reloaded',
  '请先暂停，再单步': 'Pause before stepping',
  '在子系统标题栏选择「快照」，在此恢复或分叉。':
    'Take a snapshot in a child title bar, then restore or fork it here.',
  已保存: 'Saved',
  保存: 'Save',
  新建: 'New',
  打开: 'Open',
  编辑: 'Edit',
  文件夹: 'Folder',
  文件: 'File',
  目录: 'Folder',
  示例: 'Demo',
  文档: 'Documents',
  下载: 'Downloads',
  系统: 'System',
  回收站: 'Trash',
  复制: 'Copy',
  粘贴: 'Paste',
  重命名: 'Rename',
  剪切: 'Cut',
  移到回收站: 'Move to Trash',
  还原: 'Restore',
  输入名称: 'Enter a name',
  名称: 'Name',
  项已选: 'selected',
  项: 'items',
  自举编译器: 'Bootstrap',
  输出: 'Output',
  '放弃未保存的修改？': 'Discard unsaved changes?',
  已复制: 'Copied',
  已移入回收站: 'Moved to Trash',
  已写入: 'Saved',
  已还原: 'Restored',
  已存在: 'File exists',
  '，覆盖文件？': '. Overwrite?',
  目录不存在: 'Folder not found',
  名称已存在: 'Name already exists',
  请先选择文件: 'Select a file first',
  请先保存程序: 'Save the program first',
  编译器已自举: 'Compiler rebuilt',
  请逐个复制目录内文件: 'Copy the files in this folder individually',
  把场景拖进子系统的文件管理器播放: 'Drag the scene into Files on a child desktop to play it.',
  预算: 'Budget',
  内存: 'Memory',
  磁盘: 'Storage',
  支出: 'Used',
  拨付: 'Grant',
  剩余: 'Left',
  进程: 'Process',
  状态: 'State',
  本步: 'Step',
  累计: 'Total',
  未付: 'Pending',
  上限: 'Limit',
  管理: 'Actions',
  等待消息: 'Receive',
  计时等待: 'Sleeping',
  就绪: 'Ready',
  异常: 'Error',
  结束: 'End',
  挂起: 'Suspend',
  进程已挂起: 'Process suspended',
  错误: 'Error',
  消息: 'Queue',
  内部: 'Guests',
  总支出: 'Total use',
  步: 'Step',
  余: 'left',
  秒: 's',
  飞控: 'Controller',
  '联网浏览器仅在 Windows 桌面版提供': 'The embedded browser is available on Windows',
  '下载源代码，在项目目录运行 npm ci 和 npm start。':
    'Download the source and run npm ci, then npm start in the project folder.',
  网页: 'Web tab',
  不计指令: 'outside VM accounting',
  飞行排演: 'Rehearsal',
  飞控代码: 'Controller',
  演出镜头: 'Director',
  跟随镜头: 'Follow',
  自由环绕: 'Orbit',
  风速: 'Wind',
  航向: 'Heading',
  故障: 'Fault',
  关闭故障: 'disable faults',
  开始排演: 'Fly',
  从此续演: 'Branch here',
  保存记录: 'Save flight',
  三维视图: '3D view',
  播放: 'Play',
  下一帧: 'Next frame',
  循环: 'Loop',
  排演: 'Live',
  撞击: 'Impact',
  旋翼故障: 'Rotor failure',
  着陆: 'Landed',
  飞行中: 'Flying',
  投送来源已关闭: 'Source closed',
  分组柱状图: 'Grouped bars',
  折线图: 'Line',
  连接根桌面的工作簿: 'Connect a workbook from the root desktop',
  '选择区域、标签列和数值列，多个数值列用逗号分隔。':
    'Choose a range, a label column and one or more value columns separated by commas.',
  工作簿: 'Workbook',
  区域: 'Range',
  标签: 'Labels',
  数值: 'Values',
  连接: 'Connect',
  断开: 'Disconnect',
  实时连接: 'Live',
  已断开: 'Disconnected',
  未连接: 'Not connected',
  数据源已关闭: 'Workbook closed',
  '已恢复，待重新连接': 'Restored · reconnect to update',
  请打开工作簿: 'Open a workbook',
  无效公式: 'Formula error',
  含无效值: 'Invalid data',
  版本: 'Version',
  请先打开根桌面的电子表格: 'Open Sheets on the root desktop first',
  列超出选区或缺少数据行: 'Columns outside selection or no data rows',
  进程内存不足: 'Process memory limit exceeded',
  内存配额不足: 'Memory quota exceeded',
  存储配额不足: 'Disk quota exceeded',
  三维资源超出内存配额: 'Not enough graphics memory',
  恢复超出配额: 'Not enough quota to restore',
  消息配额不足: 'Message quota exceeded',
  新实例超出磁盘配额: 'Insufficient disk space for a new system',
  内核内存不足: 'Kernel memory limit exceeded',
  目标不存在: 'No such process',
  空程序: 'Empty program',
  未知指令: 'Unknown instruction',
  无权限: 'Access denied',
  未知系统调用: 'Unknown system call',
  找不到标签: 'Missing label',
  场景节点无效: 'Invalid scene nodes',
  无效快照: 'Invalid snapshot',
  不是记录: 'Expected a record',
  计算异常: 'Arithmetic error',
  内核意外退出: 'Kernel stopped',
  '缺少 loop 调度入口': 'Missing loop entry point',
  程序不存在或过长: 'Missing or oversized program',
  保留字段: 'Reserved field',
  无效变量: 'Invalid variable',
  内核写入失败: 'Kernel write failed',
  编译器未正常结束: 'Compiler did not exit',
  编译空间不足: 'Out of compiler memory',
  仅编译器: 'Compiler only',
  不允许: 'Not allowed',
}
const keys = Object.keys(en)
  .filter((k) => k.length > 1 && /[\u3400-\u9fff]/.test(k))
  .sort((a, b) => b.length - a.length)
const pattern = new RegExp(keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gu')
export function tr(t) {
  if (locale !== 'en' || typeof t !== 'string' || !/[\u3400-\u9fff]/.test(t)) return t
  if (t.startsWith('输出 · ')) return 'Output · ' + t.slice('输出 · '.length)
  const k = t.trim()
  if (Object.hasOwn(en, k)) return t.replace(k, en[k])
  return t
    .replace(pattern, (k) => en[k])
    .replace(/([余项步秒])/g, (c) => en[c])
    .replaceAll('　', ' ')
}
// Paths belong to the virtual disk. Only the message before a path is UI text.
export function notificationText(text) {
  const pathAt = text.indexOf(' /')
  return pathAt < 0 ? tr(text) : tr(text.slice(0, pathAt)) + text.slice(pathAt)
}
export function systemName(s) {
  return !s.parentId && !s.settings.customName && s.name === '潮汐桌面' ? tr(s.name) : s.name
}
// Keep user text, formulas, filenames, code and clipboard data in their original
// language. The weak map retains the source labels when the locale changes.
const original = new WeakMap()
const skip =
  '[translate=no],textarea,pre,article,.hm-grid,.graph svg,.legend,.listing button span,webview,.tb-caption,.hm-clipboard button,' +
  '[data-testid="player-open"] option,[data-testid="chart-source"] option:not([value=""])'
function apply(n) {
  const text = n.nodeType === 3,
    el = text ? n.parentElement : n
  if (!el || el.nodeType !== 1 || el.closest(skip)) return
  const entries = original.get(n) || {}
  for (const key of text ? ['text'] : ['aria-label', 'title', 'placeholder']) {
    if (key === 'aria-label' && ['files-list', 'files-item'].includes(el.dataset.testid)) continue
    const value = text ? n.data : n.getAttribute(key)
    if (value === null) continue
    const before = entries[key]
    const src = before?.shown === value ? before.src : value
    if (!/[\u3400-\u9fff]/.test(src)) continue
    const shown = tr(src)
    entries[key] = { src, shown }
    original.set(n, entries)
    if (shown !== value) {
      if (text) n.data = shown
      else n.setAttribute(key, shown)
    }
  }
}
function subtree(n) {
  apply(n)
  if (n.nodeType === 1) {
    const walker = document.createTreeWalker(n, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (a) =>
        a.nodeType === 1 && a.matches(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    })
    while (walker.nextNode()) apply(walker.currentNode)
  }
}
export function setLanguage(code) {
  locale = code === 'en' ? 'en' : 'zh'
  if (typeof document === 'undefined') return
  document.documentElement.lang = locale === 'en' ? 'en' : 'zh-CN'
  document.title = locale === 'en' ? 'Tideland · Nested Desktop' : 'Tideland · 潮汐桌面'
  subtree(document.body)
}
export function watch() {
  new MutationObserver((records) => {
    for (const r of records)
      if (r.type === 'childList') {
        for (const n of r.addedNodes) subtree(n)
      } else apply(r.target)
  }).observe(document.querySelector('#root'), {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['title', 'placeholder', 'aria-label'],
  })
}
