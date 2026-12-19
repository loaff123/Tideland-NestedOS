// Shared display device. The only inputs to the rasterizer are submitted data,
// dimensions and the camera. No timers, physics steps or game-state references.
import * as T from '../vendor/three.module.min.js'
import { ramp, ridge, terrain, collider } from './flight.js'
const { PI, abs, max, min, cos, sin, sqrt, hypot } = Math
const P = (...a) => new T.Vector3(...a)
const tau = PI * 2
const rnd = (seed) => () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const count = (v, max) => clamp(v | 0, 0, max)
const none = [0, 0, 0]
function texture(spec) {
  const canvas = document.createElement('canvas')
  canvas.width = count(spec.w, 2048) || 1
  canvas.height = count(spec.h, 2048) || 1
  const g = canvas.getContext('2d')
  function paint(ops, depth = 0) {
    for (const [op, col, a, b, c, d] of ops) {
      if (op === 'side' && depth < 1) {
        g.save()
        if (col) {
          g.translate(spec.w, spec.h / 2)
          g.rotate(PI)
        } else g.translate(0, spec.h / 2)
        paint(a, depth + 1)
        g.restore()
        continue
      }
      g.fillStyle = g.strokeStyle = col
      if (op === 'solid') g.fillRect(0, 0, spec.w, spec.h)
      if (op === 'rect') g.fillRect(a, b, c, d)
      if (op === 'text') {
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.font = a
        g.fillText(d, b, c)
      }
      if (op === 'line' || op === 'poly') {
        const pts = op === 'line' ? b : a
        g.beginPath()
        for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
        if (op === 'line') {
          g.lineWidth = a
          g.stroke()
        } else g.fill()
      }
    }
  }
  paint(spec.ops)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
function grid(positions, indices, uv, colors) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  if (colors) g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
function shell(profile) {
  const p = [],
    uv = [],
    indices = [],
    n = 56
  const first = profile[0][0],
    range = profile.at(-1)[0] - first
  profile.forEach(([x, h, ry, rz], i) => {
    for (let j = 0; j <= n; j++) {
      const angle = (tau * j) / n - PI * 0.5
      p.push(x, h + ry * sin(angle), rz * cos(angle))
      uv.push((x - first) / range, j / n)
      const a = i * (n + 1) + j,
        b = a + n + 1
      if (i < profile.length - 1 && j < n) indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  })
  return grid(p, indices, uv)
}
function mesh(geom, m, parent) {
  const obj = new T.Mesh(geom, m)
  obj.receiveShadow = true
  obj.castShadow = !m.transparent
  parent.add(obj)
  return obj
}
function createNode(ctx, n, parent, tag = '物体', part = false) {
  const s = n.size || [1, 1, 1],
    m = ctx.material.get(n.m) || ctx.base
  let o
  switch (n.shape) {
    case 'box':
      o = mesh(new T.BoxGeometry(...s), m, parent)
      break
    case 'ball':
      o = mesh(new T.SphereGeometry(1, 24, 14), m, parent)
      o.scale.set(...s)
      break
    case 'cylinder':
      o = mesh(new T.CylinderGeometry(s[0], s[1], s[2], count(s[3] || 16, 96)), m, parent)
      break
    case 'ring':
      o = mesh(new T.RingGeometry(s[0], s[1], 100).rotateX(-PI / 2), m, parent)
      break
    case 'pipe': {
      const a = P(...n.a),
        b = P(...n.b)
      const dir = b.clone().sub(a)
      o = mesh(new T.CylinderGeometry(n.radius, n.radius, dir.length(), 12), m, parent)
      o.position.lerpVectors(a, b, 0.5)
      o.quaternion.setFromUnitVectors(P(0, 1, 0), dir.normalize())
      break
    }
    case 'shell':
      o = mesh(shell(n.profile), m, parent)
      break
    default:
      o = new T.Group()
      parent.add(o)
  }
  if (n.p) o.position.set(...n.p)
  if (n.r) o.rotation.set(...n.r)
  o.name = n.name || tag
  o.userData.part = !!(n.body || part)
  if (n.body || n.spin || n.speedFade || n.fragment !== undefined || n.keys) {
    ctx.moving.push({ n, o, parent, local: o.quaternion.clone() })
  }
  if (n.children) for (const child of n.children) createNode(ctx, child, o, o.name, o.userData.part)
}
function sky(ctx, options) {
  const s = options || {}
  const a = new T.Color(s.horizon || '#fff2dc'),
    b = new T.Color(s.zenith || '#62abde')
  const dome = new T.SphereGeometry(335, 36, 64)
  const cols = [],
    p = dome.attributes.position
  for (let i = 0; i < p.count; i++) {
    cols.push(
      ...a
        .clone()
        .lerp(b, Math.pow(clamp(p.getY(i) / 143, 0, 1), 0.53))
        .toArray(),
    )
  }
  dome.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  ctx.sky = mesh(
    dome,
    new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false }),
    ctx.root,
  )
  ctx.sky.receiveShadow = ctx.sky.castShadow = false
  ctx.sky.raycast = () => {}
  ctx.root.fog = new T.Fog(s.fog || '#d3e5ec', s.near ?? 26, s.far ?? 180)
}
function scenery(ctx, scene) {
  const g = scene.ground
  if (!g) return
  const v = scene.vegetation,
    step = g.step,
    k = count(g.radius / step, 130)
  const random = rnd(g.seed),
    rand = (a, b) => a + (b - a) * random()
  const verts = [],
    indices = [],
    cols = []
  const pal = g.colors.map((c) => new T.Color(c))
  for (let j = -k; j <= k; j++)
    for (let i = -k; i <= k; i++) {
      const x = i * step,
        z = j * step,
        h = ridge(g, x, z)
      verts.push(x, h, z)
      const c = pal[0].clone().lerp(pal[1], 0.44 + 0.21 * sin(0.55 * x + 0.14 * z) + random() * 0.29)
      c.lerp(pal[2], random() * 0.21 + max(0, 0.13 * sin(x * 0.11 - 0.45 * z)))
      cols.push(...c.toArray())
      const a = (j + k) * (k * 2 + 1) + (i + k),
        b = a + k * 2 + 1
      if (j < k && i < k) indices.push(a, b, b + 1, a, b + 1, a + 1)
    }
  const floor = mesh(
    grid(verts, indices, null, cols),
    new T.MeshLambertMaterial({ vertexColors: true }),
    ctx.root,
  )
  floor.name = '草地'
  floor.castShadow = false
  const pos = new T.Object3D()
  function batch(geom, size, name, create, shadow = true, flat = true, mat = null) {
    const inst = new T.InstancedMesh(geom, mat || new T.MeshLambertMaterial({ flatShading: flat }), size)
    inst.castShadow = inst.receiveShadow = shadow
    inst.name = name
    let pivot = 0
    function add(x, y, z, w, h, d, color, ry = 0, rz = 0) {
      pos.position.set(x, y, z)
      pos.scale.set(w, h, d)
      pos.rotation.set(0, ry, rz)
      pos.updateMatrix()
      inst.setMatrixAt(pivot, pos.matrix)
      inst.setColorAt(pivot++, new T.Color(color))
    }
    create(add)
    inst.count = pivot
    inst.frustumCulled = false
    ctx.root.add(inst)
    return inst
  }
  if (scene.peaks) {
    const m = scene.peaks,
      n = count(m.count, 220)
    batch(
      new T.ConeGeometry(1, 1, 7),
      n * 2,
      '雪峰',
      (add) => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * tau,
            r = rand(56, 93),
            x = 23 + cos(a) * r,
            z = sin(a) * r
          const h = rand(10, 31),
            w = rand(11, 24),
            c = m.colors[i % m.colors.length]
          add(x, h * 0.5 - 3, z, w, h, w, c, a)
          const f = rand(0.14, 0.33)
          add(x, h * (1 - f * 0.5) - 3, z, w * f * 1.016, h * f, w * f * 1.016, m.snow, a)
        }
      },
      false,
    )
    batch(
      new T.SphereGeometry(1, 11, 8),
      80,
      '云层',
      (add) => {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * tau,
            x = 23 + cos(a) * 80,
            z = sin(a) * 80,
            y = rand(18, 28)
          for (let j = 0; j < 5; j++)
            add(x + (j - 2) * 4, y + random(), z + rand(-1, 1), rand(4, 7), rand(1, 3.5), 5, '#fff8e5')
        }
      },
      false,
      false,
      new T.MeshLambertMaterial({ fog: false }),
    )
  }
  if (!v) return
  const trees = [],
    obstacles = (scene.colliders || []).map((o) => collider(scene, o))
  for (let i = 0; i < count(v.count, 2400); i++) {
    const x = rand(-37, 75),
      z = rand(-40, 40)
    if (x > -13 && x < 53 && abs(z) < 15) continue
    if (obstacles.some(([a, b, w, h]) => h && abs(x - a) < w / 2 + 1 && abs(z - b) < h / 2 + 1)) continue
    const y = terrain(g, x, z),
      h = rand(2, 7)
    trees.push([x, y, z, h, random() * tau])
  }
  batch(new T.ConeGeometry(1, 1, 7), trees.length * 3, '冷杉', (add) => {
    let i = 0
    for (const [x, y, z, h, t] of trees) {
      const c = v.treeColors[i++ % v.treeColors.length]
      add(x, y + h * 0.39, z, 0.21 * h, 0.6 * h, 0.21 * h, c, t)
      add(x, y + h * 0.59, z, 0.17 * h, 0.57 * h, 0.17 * h, c, t + 1)
      add(x, y + h * 0.8, z, 0.124 * h, 0.47 * h, 0.124 * h, c, t)
    }
  })
  batch(new T.CylinderGeometry(0.045, 0.08, 1, 5), trees.length, '树干', (add) => {
    for (const [x, y, z, h] of trees) add(x, y + h * 0.15, z, 1, h * 0.39, 1, '#66472f')
  })
  // Wind displacement runs in a material, driven by the submitted rotor state.
  ctx.flow = { value: new T.Vector3() }
  const grassMat = new T.MeshLambertMaterial({ side: T.DoubleSide })
  const flow = ctx.flow
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.flow = flow
    shader.vertexShader =
      'uniform vec3 flow;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec2 d = instanceMatrix[3].xz - flow.xz;
      float f = (1.-smoothstep(0.,6.,length(d))) * flow.y;
      transformed.xz += normalize(d + 0.001) * f * 2.8 * max(0.,position.y);
      transformed.y *= 1.-.74*f;
    `,
      )
  }
  const blade = grid(
    [-0.5, 0, 0, 0.5, 0, 0, 0.36, 1, 0.06, 0, 0, -0.45, 0, 0, 0.45, 0.04, 0.76, -0.23],
    [0, 1, 2, 3, 4, 5],
  )
  const total = count(v.grass, 22000)
  const inst = batch(
    blade,
    total * 2,
    '野草',
    (add) => {
      for (let i = 0; i < total; i++) {
        const x = rand(-13, 57),
          z = rand(-14, 14)
        if (scene.pads?.some(([px, pz]) => hypot(px - x, pz - z) < 6.14)) continue
        const y = terrain(g, x, z) - 0.034
        const c = v.grassColors[random() < 0.95 ? i % 3 : 3],
          h = rand(0.12, 0.4)
        add(x, y, z, 0.093, h, 0.113, c, i)
        add(x + 0.13, y, z + 0.071, 0.072, h * 0.78, 0.09, c, i + 2)
      }
    },
    false,
    false,
    grassMat,
  )
  inst.raycast = () => {}
}
function world(scene) {
  const ctx = {
    root: new T.Scene(),
    base: new T.MeshStandardMaterial({ color: '#e45e44' }),
    material: new Map(),
    moving: [],
    suns: [],
  }
  for (const [k, s] of Object.entries(scene.materials || {})) {
    const m = new T.MeshStandardMaterial({
      color: s.color || '#fff',
      metalness: s.metalness || 0,
      roughness: s.roughness ?? 0.6,
      emissive: s.emissive || '#000000',
      transparent: s.alpha !== undefined,
      opacity: s.alpha ?? 1,
    })
    if (s.texture) m.map = texture(s.texture)
    if (s.alpha !== undefined) {
      m.depthWrite = false
      m.side = T.DoubleSide
    }
    ctx.material.set(k, m)
  }
  for (const l of (scene.lights || []).slice(0, 8)) {
    const sun = new T.DirectionalLight(l.color, l.power)
    sun.castShadow = ctx.suns.length === 0
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 0.1, far: 73 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.mapSize.set(1536, 1536)
    sun.shadow.normalBias = 0.021
    sun.shadow.bias = -0.00024
    ctx.root.add(sun, sun.target)
    ctx.suns.push([
      sun,
      P(...l.p)
        .normalize()
        .multiplyScalar(32),
    ])
  }
  ctx.root.add(new T.HemisphereLight(...(scene.ambient || ['#e6f4ff', '#efc999', 1.44])))
  sky(ctx, scene.sky)
  scenery(ctx, scene)
  for (const n of scene.nodes || []) createNode(ctx, n, ctx.root)
  if (scene.effects) effects(ctx, scene.effects)
  return ctx
}

// Soft-edged, noise-shaped sprites in world space. Depth testing is kept on
// so the airframe, fragments, hangars and terrain occlude each emitter.
function effects(ctx, spec) {
  const random = rnd(spec.seed),
    canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const g = canvas.getContext('2d')
  for (let i = 0; i < 156; i++) {
    const a = random() * tau,
      r = sqrt(random()) * 31
    const x = 48 + r * cos(a),
      y = 48 + r * sin(a)
    const p = g.createRadialGradient(x, y, 0, x, y, 9 + random() * 8)
    p.addColorStop(0, `rgba(255,255,255,${0.33 - r / 120})`)
    p.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = p
    g.fillRect(0, 0, 96, 96)
  }
  const tex = new T.CanvasTexture(canvas)
  const lamp = new T.PointLight('#ff7e13', 0, 14)
  ctx.root.add(lamp)
  function cloud(length) {
    return Array.from({ length: count(length, 250) }, (_, i) => {
      const o = new T.Sprite(new T.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }))
      o.visible = false
      o.raycast = () => {}
      ctx.root.add(o)
      return { o, f: i / length, a: random() * tau, r: random(), h: random() }
    })
  }
  ctx.fx = { smoke: cloud(spec.trail), dust: cloud(spec.dust), flash: cloud(spec.flash), lamp }
}
function puff(o, x, y, z, w, h, col, alpha, angle) {
  o.visible = alpha > 0.008
  if (!o.visible) return
  o.position.set(x, y, z)
  o.scale.set(w, h, 1)
  o.material.opacity = clamp(alpha, 0, 1)
  o.material.rotation = angle
  o.material.color.set(col)
}
function setFx(ctx, s, t) {
  const { hit, x, y, z } = s,
    age = hit ? t - hit.t : -1
  const { smoke, flash, dust, lamp } = ctx.fx
  const since = s.failed < 0 ? 0 : max(0, t - s.failed)
  const power = ramp(since, 0, 0.65) * (1 - ramp(age, 3.4, 5.1))
  const wash = s.rpm * (1 - ramp(y, 0.42, 4.77))
  if (ctx.flow) ctx.flow.value.set(x, wash, z)
  lamp.position.set(x, y + 2, z)
  lamp.intensity = age < 0 ? 0 : 75 * (1 - ramp(age, 0.13, 1.27))
  for (const { o, f, a, r, h } of smoke) {
    const u = (f + t * 0.48) % 1
    const rad = (0.17 + u * (hit ? 1.31 : 0.63)) * r
    const w = (0.6 + h * 0.65 + u * 2.42) * (hit ? 1.52 : 1)
    const dx = hit ? (s.wind * 0.25 + 0.63) * u * u : -s.vx * min(since, u * 1.05)
    puff(
      o,
      x - 0.28 + dx + cos(a) * rad,
      y + 1.97 + u * (hit ? 5.41 : 2.51) + h * 0.38,
      z + sin(a) * rad,
      w,
      w,
      h > 0.65 ? '#49454b' : h > 0.31 ? '#292932' : '#12121d',
      power * (1 - u) * 0.86 * (1 - ramp(u, since * 0.79, since * 0.79 + 0.15)),
      a + t * 0.54,
    )
  }
  for (const { o, f, a, r, h } of dust) {
    if (age < 0) {
      const u = (f + t * 0.76) % 1
      const radius = 1.97 + u * 5.27
      puff(
        o,
        x + cos(a) * radius,
        0.12 + u * 0.56 + h * 0.2,
        z + sin(a) * radius,
        2.96 + r,
        0.94 + r,
        '#e8ce92',
        sin(u * PI) * wash * 0.265,
        a * 0.19,
      )
    } else {
      const rr = hit.d * (0.64 + r * 0.44) * (1 - Math.exp(-age * 1.15))
      puff(
        o,
        hit.x + cos(a) * rr,
        0.45 + age * 0.4 + h * 0.71,
        hit.z + sin(a) * rr,
        3.8 + age * 0.9,
        1.68 + age * 0.58,
        r > 0.4 ? '#d2ac78' : '#916f57',
        (1 - ramp(age, 0.28, 2.4)) * 0.79,
        a * 0.32,
      )
    }
  }
  for (const { o, f, a, r, h } of flash) {
    if (age < 0) {
      o.visible = false
      continue
    }
    const u = clamp(age, 0, 1.5),
      c = (age * 2.17 + f) % 1
    const power = 1 - ramp(age, 0.29, 1.11),
      heat = 1 - ramp(age, 1.33, 2.84)
    const radius = r * (0.53 + power * 2.57)
    const w = power * 3.3 + (1 - c) * 1.29
    puff(
      o,
      x + radius * cos(a),
      y + 0.93 + h * u * 6.12 * power + c * 1.76,
      z + sin(a) * radius,
      w,
      w * 1.18,
      h > 0.6 ? '#fff98e' : h > 0.29 ? '#ffad0c' : '#ff400b',
      heat * (1 - c * 0.72),
      a + u,
    )
  }
}
function interpolate(keys, t) {
  let i = 0
  while (i < keys.length - 1 && keys[i + 1][0] < t) i++
  const a = keys[i],
    b = keys[i + 1] || a
  const u = a === b ? 0 : ramp(t, a[0], b[0])
  return a.slice(1).map((v, j) => v + u * (b[j + 1] - v))
}
function pose(o, s, height = 0) {
  o.position.set(s.x, s.y + height, s.z)
  o.rotation.set(s.roll, -s.yaw, -s.pitch, 'YZX')
}
function aim(ctx, scene, s, t, cam, w, h) {
  const data = scene.cameras || {}
  const camera = new T.PerspectiveCamera(data.fov || 40, w / h, 0.045, 430)
  const focus = P(s.x, s.y + (scene.pads ? 1.35 : 0), s.z)
  const [x, y, z, tx, ty, tz] = interpolate(data[cam.mode] || data.show || [[0, 4, 2, 7, 0, 1, 0]], s.t)
  const look = focus.clone().add(P(tx, ty, tz))
  const delta = P(x - tx, y - ty, z - tz)
  if (cam.mode === 'free') {
    const a = cam.az || 0,
      b = clamp(cam.el ?? 0.22, -0.14, 1.48)
    delta.set(sin(a) * cos(b), sin(b), cos(a) * cos(b)).multiplyScalar(11.55)
  }
  const size = Math.max(1, (1.42 * h) / w) / clamp(cam.zoom || 1, 0.25, 4)
  delta.multiplyScalar(size)
  camera.position.copy(look).add(delta)
  camera.position.y = max(
    camera.position.y,
    terrain(scene.ground, camera.position.x, camera.position.z) + 0.29,
  )
  camera.lookAt(look)
  camera.updateMatrixWorld()
  ctx.sky.position.copy(camera.position)
  for (const [sun, p] of ctx.suns) {
    sun.position.copy(focus).add(p)
    sun.target.position.copy(focus)
  }
  for (const { n, o, local, parent } of ctx.moving) {
    const piece = s.pieces?.[n.fragment]
    if (piece) {
      if (o.parent !== ctx.root) ctx.root.add(o)
      pose(o, piece)
      o.quaternion.multiply(local)
      if (n.spin) o.rotateOnAxis(P(...axis[n.spin[0]]), s.angle * n.spin[1])
      continue
    }
    if (o.parent !== parent) parent.add(o)
    if (n.body) pose(o, s, 1.35)
    else {
      if (n.p) o.position.set(...n.p)
      o.quaternion.copy(local)
      if (n.keys) {
        const [a, b, c, rx, ry, rz] = interpolate(n.keys, s.t)
        o.position.set(a, b, c)
        o.rotation.set(rx || 0, ry || 0, rz || 0)
      }
      if (n.spin) o.rotateOnAxis(P(...axis[n.spin[0]]), s.angle * n.spin[1])
      if (n.speedFade) {
        o.visible = s.rpm > 0.46 && !s.crash
        o.material.opacity = (s.rpm - 0.46) * 0.16
      }
    }
  }
  if (ctx.fx) setFx(ctx, s, t)
  return camera
}
const axis = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]
const devices = new Map(),
  views = new WeakMap()
let gl,
  paused = false
function free(ctx) {
  const maps = new Set()
  ctx.root.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
    if (o.material?.map) maps.add(o.material.map)
    if (o.isInstancedMesh) o.dispose()
    if (o.shadow) o.shadow.dispose()
  })
  for (const m of maps) m.dispose()
}
function ready() {
  if (gl) return
  gl = new T.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' })
  gl.shadowMap.enabled = true
  gl.shadowMap.type = T.PCFSoftShadowMap
  gl.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    paused = true
  })
  gl.domElement.addEventListener('webglcontextrestored', () => {
    paused = false
    // The driver already invalidated these handles. Deleting them on the new
    // context would be an INVALID_OPERATION, so discard the CPU cache only.
    devices.clear()
  })
}
function ensure(scene) {
  const key = scene.key || JSON.stringify(scene)
  let ctx = devices.get(key)
  if (!ctx) {
    ctx = world(scene)
    if (devices.size >= 4) {
      const old = devices.keys().next().value
      free(devices.get(old))
      devices.delete(old)
    }
  }
  devices.delete(key)
  devices.set(key, ctx)
  return ctx
}
export function deviceCanvas() {
  ready()
  return gl.domElement
}
export function draw(canvas, scene, s, fxTime = s.t, cam = { mode: 'show' }) {
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  const width = Math.round(canvas.clientWidth * ratio),
    height = Math.round(canvas.clientHeight * ratio)
  if (width < 2 || height < 2) return
  // Supersample small views. In multisampled default framebuffers the GPU may
  // choose different coverage samples at sprite edges after context recovery.
  const aa = width * height <= 1500000 && width <= 2048 && height <= 2048 ? 2 : 1
  const w = width * aa,
    h = height * aa
  ready()
  if (paused) return
  const ctx = ensure(scene)
  const camera = aim(ctx, scene, s, fxTime, cam, w, h)
  // Reuse a large framebuffer even when adjacent viewports have dissimilar sizes.
  const buffer = gl.domElement
  if (buffer.width < w || buffer.height < h) gl.setSize(max(buffer.width, w), max(buffer.height, h), false)
  gl.setViewport(0, 0, w, h)
  gl.setScissor(0, 0, w, h)
  gl.setScissorTest(true)
  gl.render(ctx.root, camera)
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  canvas
    .getContext('2d', { alpha: false })
    .drawImage(buffer, 0, buffer.height - h, w, h, 0, 0, width, height)
  views.set(canvas, { scene, s: structuredClone(s), fxTime, cam, w, h })
}
export function pick(canvas, x, y) {
  const view = views.get(canvas)
  if (!view) return { name: '未载入', damage: '—' }
  const { scene, s, fxTime, cam, w, h } = view
  const ctx = ensure(scene),
    camera = aim(ctx, scene, s, fxTime, cam, w, h)
  ctx.root.updateMatrixWorld()
  const ray = new T.Raycaster()
  ray.setFromCamera({ x: x * 2 - 1, y: 1 - y * 2 }, camera)
  const hit = ray
    .intersectObjects(ctx.root.children, true)
    .find((v) => v.object.visible && !v.object.material?.transparent)
  if (!hit) return { name: '天空', damage: '—' }
  const { object, point } = hit
  if (object.userData.part) {
    return { name: object.name, damage: s.crash ? '撞击损坏' : s.failed >= 0 ? '传动故障' : '完好' }
  }
  return {
    name: object.name,
    damage: '地标',
    heading: Math.round((Math.atan2(point.z - s.z, point.x - s.x) * 180) / PI),
  }
}
