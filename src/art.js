export const h = (x) =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export const id = (a, extra = '') => 'data-testid="' + a + '" data-act="' + a + '" ' + extra
export const btn = (a, text, extra = '', cls = '') =>
  '<button type="button" ' + id(a, extra) + ' class="' + cls + '">' + text + '</button>'
export const val = (v) => ' data-value="' + h(v) + '"'
export const target = (t) => ' data-target-system-id="' + h(t) + '"'
export const kd = (key, t) => '<option value="' + h(key) + '">' + h(t) + '</option>'
const glyph = {
  files: [
    '#ffdc70',
    '#ee880d',
    '<path fill="#d78220" d="M4 14Q4 9 9 9H23L29 15H54Q60 15 60 21V51H4Z"/><rect fill="#fff8d9" x="9" y="20" width="46" height="27" rx="4"/><rect fill="currentColor" x="3" y="25" width="58" height="31" rx="6"/><path d="M8 28H56" stroke="#ffeba6" stroke-width="2"/>',
  ],
  spreadsheet: [
    '#42da9d',
    '#009069',
    '<rect x="18" y="12" width="32" height="39" rx="3" fill="white"/><path d="M19 23H50M19 32H50M19 41H50M29 22V50M40 22V50" stroke="#28b68a" stroke-width="2"/><rect x="6" y="23" width="25" height="25" rx="6" fill="#068460"/><path d="M14 30L23 41M23 30L14 41"/>',
  ],
  editor: ['#4cb6ff', '#1650c1', '<path d="M22 22L12 32L22 42M42 22L52 32L42 42M36 17L28 47"/>'],
  browser: [
    '#6beeff',
    '#1c58ce',
    '<circle cx="32" cy="32" r="22"/><path fill="#fff" stroke="none" d="M46 17L36 36L18 47L27 28Z"/><path fill="#fe7357" stroke="none" d="M46 17L36 36L27 28Z"/>',
  ],
  widgets: [
    '#ffb55d',
    '#f76343',
    '<rect x="13" y="13" width="16" height="16" rx="5" fill="#fff"/><rect x="36" y="14" width="14" height="14" rx="4"/><rect x="14" y="36" width="14" height="14" rx="4"/><rect x="35" y="35" width="16" height="16" rx="5" fill="#fff"/>',
  ],
  tasks: ['#44d5dd', '#08678b', '<path d="M9 35H20L26 18L34 46L40 27L44 35H55"/>'],
  systems: [
    '#a48aff',
    '#5536c1',
    '<path fill="#fff" stroke="none" d="M32 10L56 23L32 36L8 23Z"/><path d="M10 33L32 45L54 33M10 42L32 54L54 42" stroke-width="3"/>',
  ],
  settings: [
    '#b4cadd',
    '#51697f',
    '<circle cx="32" cy="32" r="16" stroke-width="9" stroke-dasharray="9 3.56"/><circle cx="32" cy="32" r="12"/>',
  ],
  help: [
    '#57c8ff',
    '#0476da',
    '<path d="M22 24A10 10 0 1 1 37 32Q32 35 32 39M32 48V49" stroke-width="6"/>',
  ],
  player: ['#ff9079', '#cf2751', '<path d="M24 15L49 32L24 49Z" fill="#fff"/>'],
  charts: ['#5eaaff', '#5352df', '<path d="M15 47V34M26 47V24M37 47V30M48 47V14" stroke-width="7"/>'],
  notifications: [
    '#409eea',
    '#064b8d',
    '<path d="M15 43Q20 41 20 27A12 12 0 1 1 44 27Q44 41 49 43ZM28 50H36"/>',
  ],
  start: [
    '#41d5ee',
    '#1162db',
    '<path d="M5 46Q17 6 52 15Q33 17 25 35Q41 19 57 26Q43 29 34 44Q45 37 57 39L46 51H6Z" fill="currentColor" stroke="none"/>',
  ],
}
export function icon(name) {
  if (name === 'system') name = 'systems'
  if (!glyph[name]) name = 'editor'
  const [a, b, g] = glyph[name],
    k = 'ico-' + name
  const simple = ['files', 'start'].includes(name)
  return (
    '<svg class="ico" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="' +
    k +
    '" x2=".25" y2="1"><stop stop-color="' +
    a +
    '"/><stop offset="1" stop-color="' +
    b +
    '"/></linearGradient></defs>' +
    (simple
      ? ''
      : '<rect x="3" y="3" width="58" height="58" rx="' +
        (name === 'browser' ? 30 : 14) +
        '" fill="url(#' +
        k +
        ')" stroke="#ffffff65" stroke-width="1.5"/>') +
    '<g fill="none" stroke="' +
    (simple ? 'none' : '#fff') +
    '" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">' +
    g.replaceAll('currentColor', 'url(#' + k + ')') +
    '</g></svg>'
  )
}
export function kind(path) {
  return path.endsWith('.scene')
    ? 'player'
    : path.endsWith('.sheet')
      ? 'spreadsheet'
      : path.endsWith('.snap')
        ? 'systems'
        : 'editor'
}
export const fileAttr = (p) => 'data-file-path="' + h(p) + '"'
