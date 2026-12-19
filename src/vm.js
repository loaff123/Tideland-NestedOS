import { compiler } from './programs.js'
export const size = (x) => (typeof x === 'string' ? x.length * 2 : JSON.stringify(x ?? null).length * 2)
export const copy = (x) => (x && typeof x === 'object' ? structuredClone(x) : x)
const allowed =
  'set add sub mul div mod cat eq lt gt and or if unless jmp get put fields inside calc print sys halt lines lex alias emit next status clock wake queued resume run ret load sleep kill enqueue dequeue disk store directory unlink submit sense actuate route device'.split(
    ' ',
  )
const safe = (k) => {
  if (['__proto__', 'constructor', 'prototype'].includes(String(k))) throw Error('保留字段')
  return k
}
const arg = (x) =>
  x?.[0] === '"'
    ? { q: JSON.parse(x) }
    : x === 'null'
      ? null
      : x === 'false'
        ? false
        : x === 'true'
          ? true
          : x !== '' && Number.isFinite(+x)
            ? +x
            : x
function lex(s) {
  const a = s.trim().match(/"(?:\\.|[^"\\])*"|\S+/g) || []
  return a[0]?.startsWith('#') ? [] : a
}
function emit(code, t) {
  if (!t.length) return
  if (t[0].endsWith(':')) {
    code.labels[safe(t[0].slice(0, -1))] = code.ops.length
    return
  }
  if (!allowed.includes(t[0])) throw Error('未知指令 ' + t[0])
  code.ops.push(t.map(arg))
}
function seed(src) {
  const c = { ops: [], labels: {} }
  for (const l of src.split('\n')) emit(c, lex(l))
  return c
}
export const bootstrap = seed(compiler)
export const cpu = (code, v = {}) => ({ code, pc: 0, v, out: [], state: 'ready', work: 0, pending: null })
function calc(a) {
  const n = [],
    ops = [],
    prec = { '+': 1, '-': 1, '*': 2, '/': 2 }
  const pop = () => {
    const b = n.pop(),
      x = n.pop(),
      op = ops.pop()
    n.push(op === '+' ? x + b : op === '-' ? x - b : op === '*' ? x * b : x / b)
  }
  for (const x of a) {
    if (x === '(') ops.push(x)
    else if (x === ')') {
      while (ops.length && ops.at(-1) !== '(') pop()
      ops.pop()
    } else if (prec[x]) {
      while (prec[ops.at(-1)] >= prec[x]) pop()
      ops.push(x)
    } else n.push(Number(x))
  }
  while (ops.length) pop()
  if (!Number.isFinite(n[0])) throw Error('计算异常')
  return n[0]
}
const ops = {
  add: (a, b) => +a + +b,
  sub: (a, b) => a - b,
  mul: (a, b) => a * b,
  div: (a, b) => a / b,
  mod: (a, b) => a % b,
  eq: (a, b) => a === b,
  lt: (a, b) => a < b,
  gt: (a, b) => a > b,
  and: (a, b) => a && b,
  or: (a, b) => a || b,
  cat: (a, b) => String(a) + String(b),
}
const val = (v, t) =>
  typeof t === 'string' && t.startsWith('$')
    ? Object.hasOwn(v, t.slice(1))
      ? v[t.slice(1)]
      : null
    : t && typeof t === 'object'
      ? t.q
      : t
export function instruction(p) {
  const row = p.code.ops[p.pc] || ['halt']
  const a = row.map((t) => val(p.v, t))
  let cost = 1
  for (let j = 1; j < a.length; j++)
    if (typeof a[j] === 'object' || typeof a[j] === 'string') cost += Math.floor(size(a[j]) / 96)
  return { a, cost }
}
export function execute(p, a, trap) {
  const [op, k, x, y] = a,
    v = p.v
  p.pc++
  const put = (t) => {
    v[safe(k)] = t
  }
  const go = (l) => {
    if (!Object.hasOwn(p.code.labels, l)) throw Error('找不到标签 ' + l)
    p.pc = p.code.labels[l]
  }
  if (Object.hasOwn(ops, op)) return put(ops[op](x, y))
  switch (op) {
    case 'set':
      return put(copy(x))
    case 'get':
      return put(x != null && Object.hasOwn(x, safe(y)) ? copy(x[y]) : null)
    case 'put':
      if (!k || typeof k !== 'object' || Array.isArray(k)) throw Error('不是记录')
      k[safe(x)] = copy(y)
      return
    case 'fields':
      for (const [key, t] of Object.entries(k)) v[safe(key)] = copy(t)
      return
    case 'inside':
      return put(!!x && (y.captured || (y.x >= x.l && y.y >= x.t && y.x <= x.r && y.y <= x.b)))
    case 'calc':
      return put(calc(a.slice(2)))
    case 'jmp':
      return go(k)
    case 'if':
      if (k) go(x)
      return
    case 'unless':
      if (!k) go(x)
      return
    case 'print':
      p.out.push(String(k).slice(0, 2048))
      if (p.out.length > 48) p.out.shift()
      return
    case 'halt':
      p.state = 'ended'
      return
    case 'lines':
      return put(x.split(/\r?\n/))
    case 'lex':
      return put(lex(x))
    case 'alias':
      if (v[k][0] === x) v[k][0] = y
      return
    case 'emit':
      if (!p.build) throw Error('仅编译器')
      emit(p.build, k)
      return
    default:
      if (!trap) throw Error('不允许 ' + op)
      return trap(op, k, x, y, a)
  }
}
// Compile using the currently installed assembler. Its PC, registers and
// partially emitted program can be saved just like a user continuation.
export function assemble(source, assembler = bootstrap) {
  if (typeof source !== 'string' || source.length > 256000) throw Error('程序不存在或过长')
  const p = cpu(assembler, { source })
  p.build = { ops: [], labels: {} }
  while (p.state === 'ready') {
    if (p.work++ > 150000 || p.pc >= p.code.ops.length) throw Error('编译器未正常结束')
    const row = p.code.ops[p.pc].map((t) => val(p.v, t))
    execute(p, row)
    if ((p.work % 128 === 0 || ['cat', 'put'].includes(row[0])) && size(p.v) > 4000000)
      throw Error('编译空间不足')
  }
  if (!p.build.ops.length) throw Error('空程序')
  return { ...p.build, cost: p.work + Math.ceil(source.length / 8) }
}
