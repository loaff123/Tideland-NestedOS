// A single worksheet, with bounded ranges and no host-language evaluation.
export const COLS = 26,
  ROWS = 100
export const column = (n) => String.fromCharCode(65 + n)
export const address = (x, y) => column(x) + (y + 1)
export const errors = {
  '#DIV/0!': '不能除以零',
  '#REF!': '引用超出工作表 A1:Z100',
  '#CYCLE!': '存在循环引用',
  '#VALUE!': '文本无法转换成数值',
  '#ERROR!': '公式语法错误',
  '#NUM!': '结果不是有限数值',
  '#LIMIT!': '公式太长或引用层数过多',
}

export function coordinate(name) {
  const match = /^\$?([A-Z])\$?([1-9]\d*)$/i.exec(name)
  if (!match || Number(match[2]) > ROWS) throw new Error('#REF!')
  return [match[1].toUpperCase().charCodeAt(0) - 65, Number(match[2]) - 1]
}

export function rect(a, b = a) {
  const [x, y] = coordinate(a),
    [u, v] = coordinate(b)
  return { left: Math.min(x, u), right: Math.max(x, u), top: Math.min(y, v), bottom: Math.max(y, v) }
}

export function extract(values, range) {
  const refs = String(range)
    .trim()
    .toUpperCase()
    .split(/\s*:\s*/)
  if (refs.length > 2) throw new Error('区域应形如 A1:D4')
  const { left, right, top, bottom } = rect(...refs),
    rows = []
  for (let y = top; y <= bottom; y++) {
    const row = []
    for (let x = left; x <= right; x++) row.push(values[address(x, y)] ?? '')
    rows.push(row)
  }
  return rows
}

const number = /^(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i
const literal = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i
function fail(code = '#ERROR!') {
  throw new Error(code)
}
function finite(v) {
  if (!Number.isFinite(v)) fail('#NUM!')
  return v
}
function numeric(v) {
  if (Array.isArray(v)) fail('#VALUE!')
  if (Object.hasOwn(errors, v)) fail(v)
  if (v === '') return 0
  if (typeof v !== 'number') fail('#VALUE!')
  return v
}

// Recursive descent; ranges are lists until consumed by an aggregate.
function parse(src, read, meter) {
  if (src.length > 16384) fail('#LIMIT!')
  const tokens = src.toUpperCase().match(/\$?[A-Z]+\$?\d*|(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?|\S/g) || []
  if (tokens.length > 1024) fail('#LIMIT!')
  meter.ops += tokens.length
  let pos = 0
  function consume(symbol) {
    if (tokens[pos] === symbol) {
      pos++
      return true
    }
    return false
  }
  function atom() {
    if (consume('-')) return -numeric(atom())
    if (consume('+')) return numeric(atom())
    if (consume('(')) {
      const value = expression()
      if (!consume(')')) fail()
      return value
    }
    const token = tokens[pos++]
    if (!token) fail()
    if (number.test(token)) return finite(Number(token))
    if (['SUM', 'AVERAGE', 'MIN', 'MAX', 'COUNT'].includes(token)) {
      if (!consume('(')) fail()
      let sum = 0,
        count = 0,
        min = Infinity,
        max = -Infinity
      do {
        const v = expression()
        for (const item of Array.isArray(v) ? v : [v]) {
          if (Object.hasOwn(errors, item)) fail(item)
          if (typeof item !== 'number') continue
          count++
          sum += item
          min = Math.min(min, item)
          max = Math.max(max, item)
        }
      } while (consume(','))
      if (!consume(')')) fail()
      if (token === 'COUNT') return count
      if (token === 'AVERAGE') return count ? finite(sum / count) : fail('#DIV/0!')
      if (token === 'MIN') return count ? min : 0
      if (token === 'MAX') return count ? max : 0
      return finite(sum)
    }
    if (!/^\$?[A-Z]/.test(token)) fail()
    const [x, y] = coordinate(token)
    if (!consume(':')) return read(address(x, y))
    const end = tokens[pos++]
    if (!end) fail('#REF!')
    const { left, right, top, bottom } = rect(token, end),
      list = []
    if (meter.ops > 1000000) fail('#LIMIT!')
    for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) list.push(read(address(i, j)))
    return list
  }
  function term() {
    let val = atom()
    while (tokens[pos] === '*' || tokens[pos] === '/') {
      const op = tokens[pos++],
        rhs = numeric(atom())
      if (op === '/' && rhs === 0) fail('#DIV/0!')
      val = finite(op === '*' ? numeric(val) * rhs : numeric(val) / rhs)
    }
    return val
  }
  function expression() {
    let val = term()
    while (tokens[pos] === '+' || tokens[pos] === '-') {
      const op = tokens[pos++],
        rhs = numeric(term())
      val = finite(op === '+' ? numeric(val) + rhs : numeric(val) - rhs)
    }
    return val
  }
  const result = expression()
  if (pos !== tokens.length) fail()
  return numeric(result)
}

// Build a private, memoized value table. A publication never sees a partially recalculated region.
export function calculate(cells) {
  const values = {},
    active = new Set(),
    meter = { ops: 0 }
  function read(key) {
    meter.ops++
    if (Object.hasOwn(values, key)) return values[key]
    if (active.has(key)) return '#CYCLE!'
    if (active.size >= 160) return '#LIMIT!'
    const value = String(cells[key] ?? ''),
      text = value.trim()
    if (!text) return ''
    meter.ops += Math.ceil(value.length / 16)
    active.add(key)
    try {
      if (text.startsWith('=')) values[key] = parse(text.slice(1), read, meter)
      else if (literal.test(text)) values[key] = finite(Number(text))
      else values[key] = value.startsWith("'") ? value.slice(1) : value
    } catch (error) {
      values[key] = Object.hasOwn(errors, error.message) ? error.message : '#LIMIT!'
    } finally {
      active.delete(key)
    }
    return values[key]
  }
  for (const key of Object.keys(cells)) read(key)
  return { values, cost: meter.ops }
}
