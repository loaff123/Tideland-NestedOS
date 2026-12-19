// Authoring stage for the bundled scene. The virtual filesystem receives
// JSON.stringify(scene), including geometry, paint commands and the input log.
import { advance, initial, sensors, terrain } from './flight.js'
const { PI, sin, cos } = Math
const tau = PI * 2
const materials = {}
function paint(name, color, metalness = 0.06, roughness = 0.68, extra = {}) {
  materials[name] = { color, metalness, roughness, ...extra }
}
paint('violet', '#6426bf', 0.34, 0.29)
paint('dark', '#361375', 0.39, 0.37)
paint('gold', '#ffbd1c', 0.28, 0.34)
paint('lemon', '#ffe273', 0.26, 0.38)
paint('steel', '#abc7d3', 0.66, 0.29)
paint('carbon', '#162236', 0.42, 0.37)
paint('jet', '#11121b')
paint('trim', '#dbe2ea', 0.2, 0.32)
paint('tail', '#b44025')
paint('nav', '#ff2600', 0, 0.15, { emissive: '#ff341a' })
paint('lamp', '#ffffd1', 0, 0.15, { emissive: '#fff8cf' })
paint('port', '#49ffe4', 0, 0.15, { emissive: '#41c1ab' })
paint('smear', '#a1b2d0', 0, 0.9, { alpha: 0.074 })
paint('tarmac', '#404859')
paint('concrete', '#797c7a')
paint('white', '#fffbdf')
paint('orange', '#ef602c')
paint('rust', '#bc4023')
paint('roof', '#32415b', 0.28, 0.5)
paint('window', '#254961', 0.57, 0.23)
paint('sign', '#ffffff', 0.09, 0.47, {
  texture: {
    w: 256,
    h: 128,
    ops: [
      ['solid', '#181e2d'],
      ['text', '#ffbf26', '900 86px Arial', 128, 67, '24'],
    ],
  },
})
// A continuous skin atlas wrapped around the profiled fuselage.
// The far side is rotated to read upright from the opposite direction.
const skin = [
  ['solid', '#6821ca'],
  ['rect', '#4b1593', 0, 0, 2048, 1024],
  ['rect', '#6821ca', 0, 1024, 2048, 1024],
]
const side = [
  ['poly', '#8d37da', [0, 0, 2048, 0, 2048, 298, 1080, 272, 660, 320, 300, 329, 0, 410]],
  ['poly', '#ffc318', [0, 176, 1150, 114, 2048, 106, 2048, 174, 1160, 168, 580, 213, 0, 295]],
  [
    'poly',
    '#ffc323',
    [0, 477, 300, 652, 770, 694, 1650, 720, 2048, 660, 2048, 943, 1550, 798, 644, 749, 290, 704, 0, 578],
  ],
  ['poly', '#381766', [0, 586, 290, 716, 645, 764, 1550, 815, 2048, 957, 2048, 1024, 0, 1024]],
  ['line', '#fee877', 7, [0, 456, 300, 632, 780, 677, 1660, 703, 2048, 633]],
  ['line', '#301154', 5, [545, 719, 531, 290, 570, 242, 1103, 231, 1126, 288, 1144, 730]],
  ['rect', '#281354', 1044, 357, 54, 17],
  ['rect', '#ded2eb', 1044, 356, 49, 9],
  ['rect', '#51248b', 623, 282, 354, 32],
  ['text', '#ffffff', 'bold 24px Arial', 800, 298, 'SNOW     •     RESCUE'],
  ['text', '#431087', 'italic 900 338px Arial', 797, 533, '24'],
  ['text', '#fff2cd', 'italic 900 338px Arial', 791, 524, '24'],
  ['poly', '#10152d', [1135, 186, 2048, 182, 2048, 684, 1180, 659, 1152, 623]],
  ['poly', '#112e55', [1171, 210, 2048, 204, 2048, 628, 1205, 625, 1195, 607]],
  ['poly', '#2c5d85', [1172, 210, 2048, 204, 2048, 439, 1187, 533]],
  ['poly', '#79b4c4', [1172, 210, 2048, 204, 2048, 323, 1180, 388]],
  ['poly', '#132345', [1458, 176, 1520, 170, 1623, 688, 1565, 688]],
  ['poly', '#ffbf16', [1478, 170, 1491, 168, 1596, 696, 1585, 693]],
  ['poly', '#e1fbff', [1260, 283, 1365, 264, 1210, 485, 1198, 431]],
  ['poly', '#e1fbff', [1750, 215, 1954, 215, 1846, 263, 1715, 265]],
  ['poly', '#151934', [177, 294, 418, 246, 497, 284, 461, 401, 199, 464]],
  ...Array.from({ length: 7 }, (_, i) => [
    'line',
    '#505e7c',
    11,
    [218 + i * 37, 329 - i * 7, 229 + i * 36, 427 - i * 9],
  ]),
  ...Array.from({ length: 14 }, (_, i) => ['rect', '#d0abf0', 563 + i * 42, 240 - i * 0.62, 5, 5]),
]
skin.push(['side', 0, side], ['side', 1, side])
paint('skin', '#ffffff', 0.22, 0.32, { texture: { w: 2048, h: 2048, ops: skin } })
let seed = 56105
const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
const nodes = [],
  fragments = [],
  colliders = []
const origin = [0, 0, 0]
const group = (name, p, children, extra = {}) => ({ name, p, children, ...extra })
const shape = (shape, m, p, size, r = origin, extra = {}) => ({ shape, m, p, size, r, ...extra })
const box = (...a) => shape('box', ...a)
const ball = (...a) => shape('ball', ...a)
const cyl = (...a) => shape('cylinder', ...a)
const pipe = (m, a, b, r) => ({ shape: 'pipe', m, a, b, radius: r })
function loose(name, p, radius, children) {
  const j = fragments.length
  const h = (j + 0.2) * 2.4,
    v = 2 + random() * 6
  fragments.push({
    origin: p,
    impulse: [v * sin(h), 2 + random() * 6, v * cos(h)],
    spin: [random() * 9 - 5, random() * 10 - 5, random() * 7 - 3],
    radius,
  })
  return group(name, p, children, { fragment: j })
}
const hull = [
  {
    shape: 'shell',
    m: 'skin',
    profile: [
      [-2.45, 0.21, 0.17, 0.14],
      [-2.14, 0.145, 0.38, 0.35],
      [-1.82, 0.075, 0.63, 0.66],
      [-1.41, 0.025, 0.84, 0.84],
      [-1.03, 0, 0.94, 0.94],
      [-0.62, 0, 0.98, 1],
      [-0.27, 0, 0.99, 1.01],
      [0.12, 0.007, 0.987, 1.01],
      [0.54, 0.016, 0.982, 0.98],
      [0.94, 0.006, 0.95, 0.93],
      [1.38, -0.025, 0.86, 0.84],
      [1.72, -0.1, 0.74, 0.7],
      [2, -0.16, 0.56, 0.51],
      [2.21, -0.23, 0.375, 0.34],
      [2.32, -0.28, 0.2, 0.19],
      [2.35, -0.3, 0.02, 0.018],
    ],
  },
  ball('dark', [-0.48, 0.795, 0], [1.3, 0.53, 0.73]),
  ball('carbon', [-0.4, -0.745, 0], [1.42, 0.275, 0.6]),
  box('jet', [1.43, -0.72, 0], [0.49, 0.21, 0.36]),
  cyl('lamp', [1.68, -0.72, 0], [0.12, 0.12, 0.054, 20], [0, 0, -PI / 2]),
  pipe('gold', [0.31, 0.93, 0], [0.84, 1.38, 0], 0.021),
  ball('nav', [-1.21, 1.25, 0], [0.08, 0.077, 0.08]),
]
const craft = [group('驾驶舱', origin, hull)]
for (const i of [-1, 1]) {
  hull.push(
    ball('violet', [-0.78, 0.845, 0.46 * i], [1.005, 0.39, 0.37]),
    cyl('steel', [-1.68, 0.87, 0.48 * i], [0.24, 0.21, 0.52, 24], [0, 0, PI / 2]),
    cyl('jet', [-1.953, 0.87, 0.48 * i], [0.205, 0.205, 0.024, 24], [0, 0, PI / 2]),
    cyl('carbon', [0.13, 0.875, 0.46 * i], [0.235, 0.236, 0.093, 24], [0, 0, PI / 2]),
    cyl('jet', [0.19, 0.875, 0.46 * i], [0.18, 0.18, 0.054, 20], [0, 0, PI / 2]),
    ball('steel', [0.227, 0.875, 0.46 * i], [0.1, 0.073, 0.073]),
    ball(i > 0 ? 'port' : 'nav', [0.15, 0.32, 0.968 * i], [0.095, 0.065, 0.06]),
    pipe('steel', [-1.24, -0.37, 0.84 * i], [-1.1, -0.39, 1.09 * i], 0.032),
    pipe('steel', [0.34, -0.38, 0.89 * i], [0.19, -0.39, 1.09 * i], 0.032),
    pipe('gold', [-1.14, -0.39, 1.09 * i], [0.21, -0.39, 1.09 * i], 0.046),
  )
  const rail = [
    pipe('carbon', [-1.77, 0, 0], [1.31, 0, 0], 0.073),
    pipe('carbon', [1.31, 0, 0], [1.62, 0.155, 0], 0.073),
    pipe('gold', [1.62, 0.155, 0], [1.69, 0.2, 0], 0.076),
    pipe('steel', [-1.84, 0, 0], [-1.73, 0, 0], 0.077),
  ]
  for (const k of [-1, 1]) {
    rail.push(
      pipe('carbon', [k * 0.97, 0, 0], [k * 0.66, 0.76, -0.41 * i], 0.066),
      pipe('gold', [k * 0.96, 0.04, -0.021 * i], [k * 0.82, 0.34, -0.18 * i], 0.068),
      pipe('steel', [k * 0.95, 0, 0], [k * 0.74, 0.4, -0.23 * i], 0.035),
    )
  }
  craft.push(loose('滑橇', [-0.02, -1.27, 1.04 * i], 0.091, rail))
}
const tail = [
  cyl('violet', [0.12, 0.04, 0], [0.385, 0.136, 3.68, 20], [0, 0, -PI / 2 - 0.121]),
  cyl('gold', [0.87, -0.054, 0], [0.331, 0.31, 0.22, 22], [0, 0, -PI / 2 - 0.121]),
  cyl('gold', [-0.89, 0.157, 0], [0.216, 0.195, 0.25, 22], [0, 0, -PI / 2 - 0.121]),
  cyl('lemon', [-1.14, 0.192, 0], [0.199, 0.191, 0.058, 22], [0, 0, -PI / 2 - 0.121]),
  box('violet', [-1.66, 0.53, 0], [0.65, 1.88, 0.144], [0, 0, 0.3]),
  box('gold', [-1.9, 1.315, 0], [0.66, 0.269, 0.155], [0, 0, 0.3]),
  ball('nav', [-1.95, 1.462, 0], [0.085, 0.092, 0.083]),
  box('dark', [-0.94, 0.24, 0], [0.48, 0.075, 2.46]),
  cyl('steel', [-1.602, 0.46, 0], [0.127, 0.127, 0.48, 12], [PI / 2, 0, 0]),
  cyl('gold', [-1.602, 0.46, 0.31], [0.109, 0.109, 0.138, 16], [PI / 2, 0, 0]),
]
const prop = []
for (let i = 0; i < 3; i++) {
  const fin = [
    box('carbon', [0, 0.601, 0], [0.142, 0.813, 0.059]),
    box('gold', [0, 0.955, 0], [0.146, 0.13, 0.067]),
    box('steel', [0, 0.137, 0], [0.093, 0.375, 0.066]),
  ]
  prop.push(group('桨叶', origin, fin, { r: [0, 0, (i * tau) / 3] }))
}
tail.push(group('尾桨', [-1.602, 0.46, 0.266], prop, { spin: [2, -4.85] }))
for (const i of [-1, 1]) tail.push(box('gold', [-0.96, 0.265, i * 1.199], [0.5, 0.28, 0.091], [0, 0, 0.17]))
craft.push(loose('尾梁', [-3.65, 0.436, 0], 0.38, tail))
craft.push(
  group('传动轴', origin, [
    cyl('carbon', [-0.31, 1.49, 0], [0.096, 0.127, 0.75, 22]),
    cyl('steel', [-0.31, 1.362, 0], [0.227, 0.262, 0.166, 22]),
    cyl('gold', [-0.31, 1.666, 0], [0.175, 0.185, 0.123, 22]),
    cyl('steel', [-0.31, 1.8, 0], [0.243, 0.247, 0.13, 22]),
    cyl('gold', [-0.31, 1.93, 0], [0.175, 0.218, 0.133, 22]),
    ball('gold', [-0.31, 2, 0], [0.132, 0.041, 0.132]),
  ]),
)
for (let j = 0; j < 4; j++) {
  const part = loose('主桨 ' + (j + 1), [-0.31, 1.838, 0], 0.102, [
    pipe('steel', [0.115, 0, 0], [1.095, 0, 0], 0.054),
    box('carbon', [0.61, 0, 0], [0.33, 0.166, 0.152]),
    box('gold', [0.774, 0.002, 0], [0.077, 0.168, 0.16]),
    pipe('steel', [0.192, -0.23, 0.055], [0.569, 0.01, 0.094], 0.021),
    box('carbon', [2.677, 0, 0.062], [3.47, 0.072, 0.222]),
    box('gold', [4.327, 0, 0.061], [0.205, 0.075, 0.227]),
    box('gold', [4.114, 0, 0.061], [0.067, 0.074, 0.226]),
  ])
  part.r = [0, (j * PI) / 2 + 0.175, 0]
  part.spin = [1, 1]
  craft.push(part)
}
craft.push(shape('ring', 'smear', [-0.31, 1.834, 0], [0.8, 4.41], origin, { speedFade: true }))
for (let i = 0; i < 14; i++) {
  const side = i % 2 ? 1 : -1
  craft.push(
    loose('整流罩', [-0.67 + random() * 0.52, 0.85, side * 0.584], 0.087, [
      box(i % 3 ? 'violet' : 'gold', origin, [0.12 + random() * 0.225, 0.097, 0.134 + random() * 0.117]),
    ]),
  )
}
nodes.push(group('机组', origin, craft, { body: true }))
const pads = [
  [0, 0],
  [42, 0],
]
function helipad(x, z, label) {
  colliders.push({ node: nodes.length, part: 1 })
  const a = [
    cyl('concrete', [0, 0.01, 0], [6.03, 6.3, 0.31, 80]),
    cyl('tarmac', [0, 0.163, 0], [5.92, 5.92, 0.054, 80]),
    shape('ring', 'white', [0, 0.197, 0], [4.947, 5.069]),
    shape('ring', 'gold', [0, 0.197, 0], [3.562, 3.75]),
    box('white', [0, 0.198, 0], [2.16, 0.011, 0.65]),
  ]
  for (const i of [-1, 1]) a.push(box('white', [i * 1.03, 0.198, 0], [0.69, 0.011, 3.65]))
  for (let j = 0; j < 24; j++) {
    const h = (j * tau) / 24
    const x = 5.54 * cos(h),
      z = 5.54 * sin(h)
    a.push(box(j % 6 ? 'concrete' : 'gold', [x, 0.2, z], [0.64, 0.015, 0.125], [0, -h, 0]))
    if (j % 3 === 0) {
      a.push(
        cyl('carbon', [x, 0.255, z], [0.114, 0.166, 0.156, 12]),
        ball('lamp', [x, 0.39, z], [0.097, 0.072, 0.097]),
      )
    }
  }
  nodes.push(group(label, [x, 0, z], a))
}
helipad(0, 0, '停机坪 A')
helipad(42, 0, '停机坪 B')
const ground = { seed: 993, height: 2.31, step: 2, radius: 102, colors: ['#457a4b', '#84a946', '#d5dc62'] }
function hangar(x, z, w, h) {
  const y = terrain(ground, x, z)
  colliders.push({ node: nodes.length, part: 0 })
  const a = [
    box('white', [0, h / 2 - 1.65, 0], [w, h + 3.3, 9]),
    box('roof', [0, h, 0], [w + 0.62, 0.33, 9.72]),
    box('rust', [0, h - 0.67, 4.55], [w, 0.98, 0.24]),
    box('carbon', [0, (h - 1.48) / 2, 4.55], [w * 0.77, h - 1.48, 0.24]),
    box('orange', [0, h - 0.78, 4.78], [w + 0.22, 0.37, 0.55]),
    box('sign', [0, h - 0.72, 5.07], [2.64, 1.32, 0.028]),
  ]
  for (let j = 0; j < 8; j++) {
    const t = (j - 3.5) * w * 0.095
    a.push(
      box('roof', [t, (h - 1.55) / 2, 4.733], [w * 0.093, h - 1.685, 0.19]),
      box('window', [t, h - 2.2, 4.844], [w * 0.078, 0.557, 0.06]),
    )
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      a.push(
        box('concrete', [(side * w) / 2, h / 2, -3.9 + i * 2.6], [0.18, h, 0.27]),
        box('window', [(side * w) / 2, h - 1.6, -3.09 + i * 2.06], [0.086, 1.26, 1.91]),
      )
    }
    for (let i = 0; i < 5; i++) {
      a.push(
        box(i % 2 ? 'white' : 'orange', [side * (w * 0.43), 0.28 + i * 0.48, 4.61], [0.28, 0.48, 0.28]),
      )
    }
    a.push(box('roof', [(side * w) / 2, h - 0.62, 0], [0.25, 0.36, 9.22]))
  }
  for (let i = 0; i < 10; i++)
    a.push(box('concrete', [((i - 4.5) * w) / 10, h + 0.16, 0], [0.076, 0.091, 9.34]))
  nodes.push(group('机库', [x, y, z], a))
}
hangar(-8, -18, 13, 5.8)
hangar(10, -24, 15, 6.4)
hangar(41, -19, 18, 7)
const tower = [
  box('white', [0, 4, 0], [3.32, 10, 3.32]),
  box('orange', [0, 7.5, 0], [3.41, 1.17, 3.41]),
  box('roof', [0, 9.2, 0], [5.2, 0.47, 5.2]),
  box('window', [0, 10.46, 0], [4.24, 2.1, 4.24]),
  box('orange', [0, 11.64, 0], [4.91, 0.36, 4.91]),
  box('roof', [0, 11.92, 0], [4.75, 0.205, 4.75]),
  cyl('white', [0, 13.8, 0], [0.055, 0.14, 4, 12]),
  ball('nav', [0, 15.86, 0], [0.15, 0.15, 0.15]),
]
for (const x of [-2.07, -0.675, 0.675, 2.07]) {
  tower.push(box('trim', [x, 10.48, 2.12], [0.08, 2.1, 0.12]))
}
nodes.push(group('塔台', [26, 0, -13], tower))
colliders.push({ node: nodes.length - 1, part: 3 })
for (const [x, z] of [
  [-3, -8],
  [13, -7],
  [49, -7],
  [53, 7],
  [-13, 8],
]) {
  const y = terrain(ground, x, z)
  nodes.push(
    group(
      '风向袋',
      [x, y, z],
      [
        cyl('steel', [0, 2.2, 0], [0.066, 0.092, 4.7, 14]),
        ...Array.from({ length: 5 }, (_, i) =>
          cyl(
            i % 2 ? 'white' : 'orange',
            [0.37 * i + 0.19, 4.5 - 0.093 * i, 0],
            [0.34 - 0.038 * i, 0.302 - 0.038 * i, 0.383, 20],
            [0, 0, 1.324],
          ),
        ),
      ],
    ),
  )
  colliders.push({ node: nodes.length - 1, part: 0 })
}
export const scene = {
  title: '第 24 机组 · 雪线以南',
  duration: 15,
  fps: 30,
  altitude: 7.4,
  events: [],
  nodes,
  materials,
  pads,
  ground,
  colliders,
  fragments,
  sky: { horizon: '#fff1d6', zenith: '#239fde', fog: '#c6dfef', near: 12, far: 107 },
  lights: [{ p: [6, 10, 5], color: '#fff1d5', power: 2.52 }],
  ambient: ['#e1efff', '#f7d9b6', 1.55],
  cameras: {
    fov: 38,
    show: [
      [0, 5.32, 2.55, 9.6, -0.78, 0.22, 0],
      [2, 5.65, 2.43, 9.98, -0.8, 0.32, 0],
      [4.62, 3.55, 0.72, 11.43, 0.12, 0.24, 0],
      [7.22, -0.65, 0.82, 11.92, 0.12, 0.33, 0],
      [8.43, 1.3, 2.2, 12.26, -0.26, 0.23, 0],
      [9.58, 2.3, 3.86, 15.48, 0, 0.97, 0],
      [10.68, 2.41, 3.62, 14.56, 0.16, 0.58, 0],
      [13.84, 3.52, 3.41, 10.89, -0.06, 0.52, 0],
      [15, 3.52, 3.41, 10.89, -0.06, 0.52, 0],
    ],
    follow: [[0, -6.5, 3.2, 9.6, 0, 0, 0]],
  },
  vegetation: {
    count: 685,
    grass: 8790,
    treeColors: ['#275959', '#37614d', '#4f8144', '#789047'],
    grassColors: ['#507642', '#88b340', '#c8d55e', '#e6eee0'],
  },
  peaks: { count: 66, colors: ['#546784', '#687aae', '#526599', '#5f7291'], snow: '#fffcf0' },
  effects: { seed: 277, trail: 60, flash: 54, dust: 74 },
}
// Only at scene authoring: fly once to store the sequence of commands. During
// playback the integrator consumes these constants, never the controller.
function record() {
  const s = initial(scene)
  scene.events.push({ t: 0, fault: 7.8, heading: 0, wind: 0 })
  for (let i = 0; i < 202; i++) {
    const t = i / 20
    advance(scene, s, t)
    const { tx, ty, tz, th, x, y, z, vx, vy, vz, roll, pitch, yaw, dp, dr, dy } = sensors(scene, s)
    const turn = 0.22 * sin(Math.min(1, Math.max(0, (t - 3) / 4.5)) * PI)
    const round = (q) => Number(q.toFixed(5))
    scene.events.push({
      t,
      lift: round(1 + 0.32 * (ty - y) - 0.34 * vy + 0.5 * (pitch * pitch + roll * roll)),
      pitch: round(3.4 * (tx - x) - 6.2 * vx - 59 * pitch - 11 * dp),
      roll: round(3.4 * (tz - z) - 6.2 * vz - 59 * roll - 11 * dr),
      yaw: round(5 * (th + turn - yaw) - 3 * dy),
    })
  }
}
record()
