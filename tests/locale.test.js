import test from 'node:test'
import assert from 'node:assert/strict'
import { notificationText, setLanguage, systemName, tr } from '../src/i18n.js'
import { localizeSampleLog, runtime } from '../src/runtime.js'

test('English messages preserve custom paths, including words that are UI labels', () => {
  setLanguage('en')
  const path = '/Documents/新文件 系统 快照 5秒.td'
  assert.equal(notificationText('已写入 ' + path), 'Saved ' + path)
  assert.equal(notificationText('已保存 · ' + path), 'Saved · ' + path)
  assert.equal(tr('新文件.td'), 'New file.td')
  assert.equal(tr('新目录'), 'New folder')
  assert.equal(tr('输出 · 新文件.td'), 'Output · 新文件.td')
  assert.equal(tr('连接根桌面的工作簿'), 'Connect a workbook from the root desktop')
  setLanguage('zh')
  assert.equal(notificationText('已写入 ' + path), '已写入 ' + path)
  assert.equal(tr('新目录'), '新目录')
})

test('a fresh desktop and its children get localized logs without rewriting user data', () => {
  const zh = '/Documents/航站日志.txt'
  const en = '/Documents/Flight log.txt'
  setLanguage('zh')
  const { files } = runtime().root
  assert.match(files[zh], /新建子系统/)
  setLanguage('en')
  const m = runtime({}, { files })
  assert.equal(systemName(m.root), 'Tideland')
  assert.match(m.root.files[en], /New system/)
  assert.match(m.create(m.root).files[en], /New system/)
  assert.ok(!Object.hasOwn(m.root.files, zh))
  assert.match(files[zh], /新建子系统/)
  assert.equal(runtime({}, { files: { ...files, [zh]: '文件' } }).root.files[zh], '文件')
  const conflict = { ...files, [en]: 'My own log' }
  assert.deepEqual(runtime({}, { files: conflict }).root.files, conflict)
  const disk = m.root.disk
  const editor = m.open(m.root, 'editor', en)
  setLanguage('zh')
  assert.equal(localizeSampleLog(m.root), false)
  m.dismiss(m.root, editor)
  assert.equal(localizeSampleLog(m.root), true)
  assert.equal(m.root.files[zh], files[zh])
  setLanguage('en')
  assert.equal(localizeSampleLog(m.root), true)
  assert.equal(m.root.disk, disk)
  m.root.name = '系统 文件'
  assert.equal(systemName(m.root), '系统 文件')
  setLanguage('zh')
  assert.equal(systemName(m.root), '系统 文件')
})
