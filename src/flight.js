// Fixed substeps and a zero-order control hold. No dependence on wall time, display
// rate, previous camera or renderer. Every field below belongs to the snapshot.
const { sin, cos, PI, abs, min, max, hypot } = Math
const clamp = (x, a, b) => min(b, max(a, x))
export function ramp(t, a, b) {
  const f = clamp((t - a) / (b - a), 0, 1)
  return f * f * (3 - 2 * f)
}
export const hz = 120
const dt = 1 / hz

// Device and solver share the same triangle grid. Each quad is split NW–SE.
export function ridge(g, x, z) {
  const d = max(0, abs(z) - 6, -x - 7, x - 49)
  return (
    (1 - Math.exp(-d * d * 0.006)) *
    g.height *
    (0.38 +
      0.75 * sin(x * 0.19 + z * 0.04) * cos(z * 0.17) +
      0.6 * sin(z * 0.26 + x * 0.12) +
      0.26 * sin(z * 0.44 - x * 0.35))
  )
}
export function terrain(g, x, z) {
  if (!g) return 0
  const w = g.step,
    a = Math.floor(x / w) * w,
    b = Math.floor(z / w) * w
  const u = (x - a) / w,
    v = (z - b) / w
  const diag = (1 - max(u, v)) * ridge(g, a, b) + min(u, v) * ridge(g, a + w, b + w)
  return diag + (v > u ? (v - u) * ridge(g, a, b + w) : (u - v) * ridge(g, a + w, b))
}
// Obstacle footprints read the same nodes and dimensions as the display device.
export function collider(scene, entry) {
  if (Array.isArray(entry)) return entry
  const n = scene.nodes[entry.node],
    a = n.children[entry.part],
    p = n.p
  const x = p[0] + a.p[0],
    z = p[2] + a.p[2],
    y = p[1] + a.p[1]
  return a.shape === 'cylinder'
    ? [x, z, a.size[0], 0, y + a.size[2] / 2]
    : [x, z, a.size[0], a.size[2], y + a.size[1] / 2]
}
export function surface(scene, x, z, r = 0) {
  let y = terrain(scene.ground, x, z)
  for (const shape of scene.colliders || []) {
    const [a, b, w, h, top] = collider(scene, shape)
    if (
      h ? abs(x - a) <= w / 2 + r && abs(z - b) <= h / 2 + r : (x - a) ** 2 + (z - b) ** 2 <= (w + r) ** 2
    )
      y = max(y, top)
  }
  return y
}
export function initial(scene) {
  const a = scene.pads?.[0] || [0, 0]
  return {
    t: 0,
    n: 0,
    read: 0,
    x: a[0],
    z: a[1],
    y: surface(scene, a[0], a[1]),
    vx: 0,
    vy: 0,
    vz: 0,
    roll: 0,
    pitch: 0,
    yaw: 0,
    dp: 0,
    dr: 0,
    dy: 0,
    rpm: 0,
    angle: 0,
    crash: false,
    landed: false,
    air: false,
    wind: 0,
    heading: 0,
    fault: -1,
    failed: -1,
    damaged: 0,
    u: { lift: 0, pitch: 0, roll: 0, yaw: 0 },
    pieces: [],
    ...structuredClone(scene.initial || {}),
  }
}
export function sensors(scene, s) {
  const { t, x, y, z, vx, vy, vz, pitch, roll, yaw, dp, dr, dy, wind, heading, fault, rpm } = s
  const a = scene.pads?.[0] || [0, 0],
    b = scene.pads?.[1] || [42, 0]
  const f = ramp(t, 2.5, 9.8)
  const th = (heading * PI) / 180
  const u = (b[0] - a[0]) * f,
    v = (b[1] - a[1]) * f
  const ty =
    surface(scene, b[0], b[1]) + (scene.altitude || 7) * ramp(t, 1, 3.6) * (1 - ramp(t, 10, 12.8)) - 0.17
  return {
    t,
    x,
    y,
    z,
    vx,
    vy,
    vz,
    pitch,
    roll,
    yaw,
    dp,
    dr,
    dy,
    wind,
    heading,
    fault,
    rpm,
    tx: a[0] + u * cos(th) - v * sin(th),
    ty,
    tz: a[1] + v * cos(th) + u * sin(th),
    th,
  }
}

// Local position transformed by a YZX rotation, with downward pitch positive.
export function rotate([x, y, z], p, r, h) {
  const a = y * cos(r) - z * sin(r),
    b = y * sin(r) + z * cos(r)
  const c = x * cos(p) + a * sin(p)
  return [c * cos(h) - b * sin(h), a * cos(p) - x * sin(p), c * sin(h) + b * cos(h)]
}
function impact(scene, s) {
  const t = s.n / hz,
    d = hypot(s.vy, s.vx, s.vz)
  s.crash = true
  s.hit = { x: s.x, y: s.y, z: s.z, t, d, roll: s.roll, yaw: s.yaw, pitch: s.pitch, vx: s.vx, vz: s.vz }
  s.pieces = (scene.fragments || []).map(({ origin, impulse, spin, radius }, i) => {
    const [x, y, z] = rotate(origin, s.pitch, s.roll, s.yaw)
    const [a, b, c] = rotate(impulse, 0, 0, s.yaw + s.angle * 0.15)
    const f = 0.6 + 0.04 * d
    return {
      x: s.x + x,
      y: max(s.y + radius, s.y + 1.35 + y),
      z: s.z + z,
      vx: s.vx * 0.64 + a * f,
      vy: b * f,
      vz: s.vz * 0.64 + c * f,
      pitch: s.pitch,
      roll: s.roll,
      yaw: s.yaw,
      spin: spin.map((q) => q * f),
      radius,
    }
  })
}
function debris(scene, s, t) {
  const k = t - s.hit.t,
    h = s.hit
  s.vx *= 0.971
  s.vz *= 0.971
  s.x += s.vx * dt
  s.z += s.vz * dt
  const floor = surface(scene, s.x, s.z) - 0.21
  s.y = max(floor, h.y + min(0, s.vy) * k - 5 * k * k)
  const settled = Math.round((h.roll - 1.34) / PI) * PI + 1.34
  s.roll = settled + (h.roll - settled) * Math.exp(-5 * k) * cos(k * 6)
  s.pitch = h.pitch * Math.exp(-4 * k) * cos(k * 8)
  s.yaw = h.yaw + clamp(s.dy, -4, 4) * 0.32 * (1 - Math.exp(-3 * min(3, k)))
  s.rpm *= 0.94
  for (const q of s.pieces) {
    if (q.still) continue
    q.vy -= 12 * dt
    q.x += q.vx * dt
    q.z += q.vz * dt
    q.y += q.vy * dt
    const y = surface(scene, q.x, q.z) + q.radius
    if (q.y < y) {
      q.y = y
      q.vx *= 0.58
      q.vz *= 0.58
      q.vy = abs(q.vy) * 0.24
      q.spin = q.spin.map((v) => v * 0.5)
      if (q.vy < 0.4) {
        q.still = true
        q.pitch = q.roll = 0
        q.vx = q.vy = q.vz = 0
        continue
      }
    }
    q.pitch += q.spin[0] * dt
    q.roll += q.spin[1] * dt
    q.yaw += q.spin[2] * dt
  }
}

function integrate(scene, s) {
  const t = s.n / hz
  if (s.crash) {
    debris(scene, s, t)
    return
  }
  if (s.failed < 0 && s.fault >= 0 && t >= s.fault) s.failed = t
  const e = s.failed < 0 ? 0 : t - s.failed
  const f = (s.damaged = ramp(e, 0.08, 1.3))
  s.rpm = ramp(t, 0, 1.4) * (1 - 0.84 * f)
  s.angle += dt * 27 * s.rpm
  // Positive feedback away from level, counteracted only by controller samples.
  const u = s.u,
    b = 1 - f
  s.dp +=
    dt * (clamp(u.pitch, -14, 14) * b + 5.8 * sin(s.pitch) + 0.48 * sin(4 * t) + 2.8 * f - 0.27 * s.dp)
  s.dr +=
    dt *
    (clamp(u.roll, -14, 14) * b +
      7.5 * sin(s.roll) +
      0.42 * cos(3 * t) +
      s.wind * 0.106 +
      7 * f -
      0.25 * s.dr)
  s.dy += dt * (clamp(u.yaw, -4, 4) * b + 3.9 * f - 0.23 * s.dy)
  s.pitch += s.dp * dt
  s.roll += s.dr * dt
  s.yaw += s.dy * dt
  const L = 9.81 * clamp(u.lift, 0, 2.05) * s.rpm * s.rpm
  s.vx += dt * (L * sin(s.pitch) * cos(s.roll) - s.vx * 0.19)
  s.vz += dt * (L * sin(s.roll) - s.vz * 0.25 + s.wind * 0.46)
  s.vy += dt * (L * cos(s.roll) * cos(s.pitch) - 9.81 - 0.12 * s.vy)
  s.x += s.vx * dt
  s.z += s.vz * dt
  s.y += s.vy * dt
  const floor = surface(scene, s.x, s.z, 0.64)
  if (s.y > floor + 0.15) s.air = true
  if (s.y <= floor) {
    const unsafe =
      s.vy < -2.5 || hypot(s.vx, s.vz) > 3 || abs(s.pitch) + abs(s.roll) > 0.58 || floor - s.y > 0.5
    // Side contacts should not teleport an aircraft to the roof.
    if (s.air && unsafe) {
      if (floor - s.y < 0.44) s.y = floor
      impact(scene, s)
      if (floor - s.y > 0.44) {
        s.vx *= -0.28
        s.vz *= -0.28
      }
      return
    }
    s.y = floor
    if (s.air) {
      s.landed = true
      s.air = false
      s.touch = { x: s.x, z: s.z, t }
    }
    s.vy = 0
    s.vx *= 0.83
    s.vz *= 0.83
    s.pitch *= 0.85
    s.roll *= 0.85
    s.dp *= 0.85
    s.dr *= 0.85
  } else if (s.air) s.landed = false
}
const input = ['wind', 'heading', 'fault'],
  control = ['pitch', 'roll', 'yaw', 'lift']
export function advance(scene, s, until, events = scene.events || []) {
  if (until < s.t) {
    for (const k in s) delete s[k]
    Object.assign(s, initial(scene))
  }
  const stop = Math.round(until * hz)
  for (; s.n < stop; s.n++) {
    while (s.read < events.length && Math.round(events[s.read].t * hz) <= s.n) {
      const e = events[s.read++]
      for (const key of input) if (Number.isFinite(e[key])) s[key] = e[key]
      for (const key of control) if (Number.isFinite(e[key])) s.u[key] = e[key]
    }
    if (scene.pads) integrate(scene, s)
  }
  s.t = until
  return s
}
