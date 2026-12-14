import * as T from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { hall, levels, receptionDepth as gate, steps, threshold } from './places';

type Surface = T.Material | string;
type Tools = {
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: Surface,
    angle?: number,
  ): T.Mesh;
  plane(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    m: T.Material,
    angle?: number,
  ): T.Mesh;
  put(node: T.Object3D, x: number, z: number, angle?: number, y?: number): void;
  paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): T.CanvasTexture;
  barrier(x: number, z: number, w: number, d: number): void;
  brand: T.MeshBasicMaterial;
  tiles(w: number, d: number): T.MeshPhongMaterial;
};
const pi = Math.PI;
const street = levels[levels.length - 1],
  landing = levels[levels.length - 2];
const front = threshold - 0.16;

// Uneven rolled enamel and patterned glass catch light at different scales.
function stipple(c: CanvasRenderingContext2D, amount: number) {
  const { width, height } = c.canvas;
  const image = c.getImageData(0, 0, width, height);
  let seed = 227;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const value = amount * (seed / 2147483647 - 0.5);
    for (let k = 0; k < 3; k++) image.data[i + k] += value;
  }
  c.putImageData(image, 0, 0);
}

function sign({ put, box, plane, paint }: Tools) {
  const pearl = new T.MeshPhongMaterial({ color: 0xc7d1de, specular: 0x505760, shininess: 33 });
  const yellow = new T.MeshPhongMaterial({ color: 0xf8bf29, shininess: 22 });
  const dark = new T.MeshPhongMaterial({ color: 0x2b303b });
  function relief(path: T.Shape, x: number, y: number, material: T.Material, depth = 0.064) {
    const form = new T.ExtrudeGeometry(path, {
      depth,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 3,
      curveSegments: 16,
    });
    put(new T.Mesh(mergeVertices(form), material), x, front + 0.047, 0, y);
  }
  const s = new T.Shape();
  s.moveTo(0.197, 0.192);
  s.bezierCurveTo(-0.179, 0.32, -0.307, 0.159, -0.117, -0.001);
  s.bezierCurveTo(-0.007, -0.104, 0.072, -0.166, -0.198, -0.114);
  s.lineTo(-0.198, -0.225);
  s.bezierCurveTo(0.147, -0.327, 0.32, -0.156, 0.133, 0.021);
  s.bezierCurveTo(0.062, 0.09, -0.034, 0.157, 0.197, 0.088);
  s.closePath();
  for (const x of [-0.325, 0.325]) relief(s, x, 2.16, pearl);
  box(0, 2.017, front + 0.079, 0.103, 0.228, 0.064, pearl);
  const circle = (r: number) => {
    const ring = new T.Shape();
    ring.absarc(0, 0, r, 0, 2 * pi);
    return ring;
  };
  relief(circle(0.061), 0, 2.167, pearl);
  const pin = new T.Shape();
  pin.moveTo(0, -0.36);
  pin.lineTo(-0.228, -0.11);
  pin.bezierCurveTo(-0.382, 0.091, -0.187, 0.278, 0, 0.278);
  pin.bezierCurveTo(0.187, 0.278, 0.382, 0.091, 0.228, -0.11);
  pin.closePath();
  pin.holes.push(circle(0.133));
  relief(pin, 0, 2.672, yellow, 0.094);
  relief(circle(0.136), 0, 2.672, dark, 0.025);
  for (const x of [-0.29, 0, 0.29]) box(x, 2.106, front + 0.024, 0.04, 0.036, 0.065, dark);
  const feed = new T.CatmullRomCurve3([
    new T.Vector3(0, 1.96, front + 0.04),
    new T.Vector3(-0.011, 1.818, front + 0.015),
    new T.Vector3(0.021, 1.674, front + 0.009),
    new T.Vector3(0.05, 1.645, front - 0.1),
    new T.Vector3(0.087, 1.662, gate + 0.02),
  ]);
  put(new T.Mesh(new T.TubeGeometry(feed, 16, 0.0045, 5, false), dark), 0, 0);
  const number = paint(156, 128, (c) => {
    c.font = 'bold 98px Arial';
    c.shadowColor = '#382011';
    c.shadowBlur = 4;
    c.shadowOffsetX = 6;
    c.shadowOffsetY = 9;
    const metal = c.createLinearGradient(0, 24, 0, 91);
    metal.addColorStop(0, '#838789');
    metal.addColorStop(0.39, '#ffffff');
    metal.addColorStop(0.58, '#858793');
    metal.addColorStop(1, '#ecf4f8');
    c.fillStyle = metal;
    c.fillText('54', 18, 89);
  });
  plane(
    0.83,
    1.49,
    front + 0.009,
    0.139,
    0.122,
    new T.MeshBasicMaterial({ map: number, transparent: true }),
  );
}

// Street glazing. The two bands of vinyl face opposite sides of the window.
function storefront({ box, plane, put, brand, paint }: Tools) {
  const iron = new T.MeshPhongMaterial({ color: 0x282b2b, specular: 0x5e6461 });
  const ivory = new T.MeshPhongMaterial({ color: 0xebe9e1 });
  const glass = new T.MeshBasicMaterial({
    map: paint(512, 256, (c) => {
      const sky = c.createLinearGradient(0, 0, 0, 256);
      sky.addColorStop(0, '#6284ab66');
      sky.addColorStop(0.56, '#cbe1f119');
      sky.addColorStop(1, '#33465c5e');
      c.fillStyle = sky;
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = '#e1eafd18';
      c.transform(1, 0, -0.62, 1, 0, 0);
      for (const x of [164, 193, 468]) c.fillRect(x, 0, x === 193 ? 4 : 21, 256);
    }),
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const decal = brand.clone();
  decal.transparent = true;
  decal.side = T.DoubleSide;
  const x = 3.32,
    w = 3.96,
    z = gate;
  box(x, 0.065, z, w, 0.13, 0.23, '#f2eadb');
  box(x, 2.861, z, w, 0.28, 0.26, '#ece8de');
  plane(x, 1.425, z, w, 2.59, glass);
  for (const sx of [-1, 1]) {
    box(x + (sx * w) / 2, 1.436, z, 0.084, 2.72, 0.21, ivory);
    box(x + (sx * w) / 2, 1.436, z + 0.09, 0.038, 2.72, 0.125, iron);
  }
  for (const y of [0.146, 0.21, 0.48, 0.86, 1.03, 1.42, 1.91, 2.09, 2.68])
    box(x, y, z + 0.078, w, 0.022, 0.032, y > 1 ? ivory : iron);
  for (let i = 0; i < 19; i++) {
    const px = x + (i - 9) * 0.214;
    box(px, 1.843, z + 0.072, 0.016, 1.655, 0.022, ivory);
    box(px, 0.322, z + 0.072, 0.016, 0.34, 0.022, iron);
  }
  const arch = new T.TorusGeometry(0.515, 0.011, 6, 36, pi);
  const wheel = new T.TorusGeometry(0.167, 0.011, 6, 32);
  const scroll = new T.TorusGeometry(0.064, 0.009, 6, 24);
  for (let i = -1; i <= 1; i++) {
    const px = x + i * 1.285;
    put(new T.Mesh(arch, ivory), px, z + 0.044, 0, 2.092);
    put(new T.Mesh(wheel, iron), px, z + 0.044, 0, 0.666);
    for (const side of [-1, 1]) {
      for (const y of [0.555, 0.784])
        put(new T.Mesh(scroll, iron), px + 0.22 * side, z + 0.059, 0, y);
      for (const angle of [-1, 1]) {
        const bar = box(px + side * 0.425, 0.668, z + 0.063, 0.448, 0.016, 0.016, iron);
        bar.rotation.z = angle * 0.52;
      }
    }
  }
  for (const [i, y] of [1.291, 1.83].entries()) {
    box(x, y, z - 0.022, w, 0.4, 0.013, ivory);
    for (const side of [-1, 1])
      for (const offset of [-0.914, 0.914]) {
        const panel = plane(
          x + offset,
          y,
          z - 0.022 + side * 0.008,
          1.099,
          0.355,
          decal,
          side === 1 ? 0 : pi,
        );
        if (side === -1 && i === 0) panel.scale.x *= -1;
      }
  }
}

function grilles({ box, put, plane, barrier, paint }: Tools) {
  const enamel = paint(128, 256, (c) => {
    const tone = c.createLinearGradient(0, 0, 40, 256);
    tone.addColorStop(0, '#5b6065');
    tone.addColorStop(0.13, '#80858b');
    tone.addColorStop(0.85, '#91979b');
    tone.addColorStop(1, '#696e73');
    c.fillStyle = tone;
    c.fillRect(0, 0, 128, 256);
    const border = c.createLinearGradient(0, 0, 128, 0);
    border.addColorStop(0, '#231c2194');
    border.addColorStop(0.13, '#231c2100');
    border.addColorStop(0.93, '#231c2100');
    border.addColorStop(1, '#231c2180');
    c.fillStyle = border;
    c.fillRect(0, 0, 128, 256);
    stipple(c, 15);
  });
  const alloy = new T.MeshPhongMaterial({ map: enamel, shininess: 39, specular: 0x596068 });
  const deep = new T.MeshPhongMaterial({ color: 0x292b2c, shininess: 25 });
  const pebbles = paint(128, 384, (c) => {
    const light = c.createLinearGradient(0, 0, 128, 0);
    light.addColorStop(0, '#45413b');
    light.addColorStop(0.16, '#767875');
    light.addColorStop(0.42, '#6c6a62');
    light.addColorStop(0.72, '#525352');
    light.addColorStop(1, '#322e29');
    c.fillStyle = light;
    c.fillRect(0, 0, 128, 384);
    stipple(c, 76);
  });
  const frost = new T.MeshPhongMaterial({
    map: pebbles,
    bumpMap: pebbles,
    bumpScale: 0.0012,
    transparent: true,
    opacity: 0.74,
    shininess: 43,
    side: T.DoubleSide,
  });
  const arc = new T.TorusGeometry(0.065, 0.007, 6, 18, pi);
  for (const x of [-0.575, 0.565]) box(x, 0.518, gate, 0.058, 2.226, 0.108, alloy);
  box(0, 1.626, gate, 1.2, 0.064, 0.112, alloy);
  for (const y of [-0.381, 0.632, 1.412]) {
    put(
      new T.Mesh(new T.CylinderGeometry(0.013, 0.013, 0.105, 10), deep),
      -0.516,
      gate - 0.049,
      0,
      y,
    );
    box(-0.535, y, gate - 0.044, 0.041, 0.093, 0.014, alloy);
  }
  const width = 0.333;
  barrier(0.411, gate, width, 0.12);
  barrier(-0.53, gate - 0.417, 0.1, 0.86);
  // Fixed narrow panel on the right, the wide leaf folded along the left reveal.
  for (const fixed of [false, true]) {
    const cx = fixed ? 0.408 : -0.531,
      cz = fixed ? gate : gate - 0.419;
    const w = fixed ? width : 0.795,
      angle = fixed ? 0 : pi / 2;
    const at = (u: number, v: number) => (fixed ? [cx + u, cz + v] : [cx + v, cz - u]);
    function rail(
      u: number,
      y: number,
      v: number,
      width: number,
      height: number,
      depth: number,
      m: Surface = alloy,
    ) {
      const [x, z] = at(u, v);
      return box(x, y, z, width, height, depth, m, angle);
    }
    const times = fixed ? 1 : 3;
    rail(0, -0.137, 0, w, 0.848, 0.038);
    for (const j of [-1, 1]) {
      rail(j * (w / 2 - 0.019), 0.512, 0, 0.04, 2.157, 0.054);
      rail(0, 0.934 + j * 0.627, 0, w, 0.042, 0.052);
      rail(j * (w / 2 - 0.048), -0.144, 0.025, 0.012, 0.773, 0.01);
    }
    for (const y of [-0.531, 0.242]) rail(0, y, 0.024, w - 0.085, 0.013, 0.012);
    plane(cx, 0.931, cz, w - 0.055, 1.236, frost, angle);
    for (const y of [0.351, 1.523]) rail(0, y, 0.055, w - 0.054, 0.018, 0.024, deep);
    for (let i = 0; i < times; i++) {
      const u = (i - (times - 1) / 2) * 0.22;
      const [x, z] = at(u, 0.055);
      put(new T.Mesh(arc, deep), x, z, angle, 1.312);
      for (const side of [-1, 1]) rail(u + side * 0.065, 0.834, 0.055, 0.014, 0.969, 0.014, deep);
    }
    if (!fixed) {
      rail(0.332, 0.482, 0.101, 0.021, 0.39, 0.024, deep);
      for (const y of [0.311, 0.653]) rail(0.332, y, 0.063, 0.021, 0.027, 0.087, deep);
    }
  }
  // Open black glazed doors into the office. Both leaves sit inside the room.
  for (const side of [-1, 1]) {
    const z = 0.94 + side * 0.635;
    for (const x of [0.8, 1.083, 1.364]) box(x, 1.098, z, 0.041, 2.175, 0.049, deep);
    box(1.083, 0.252, z, 0.57, 0.47, 0.038, deep);
    for (let i = 0; i < 5; i++) box(1.083, 0.491 + i * 0.419, z, 0.57, 0.041, 0.045, deep);
    plane(1.083, 1.315, z, 0.546, 1.667, frost);
    barrier(1.083, z, 0.616, 0.046);
    box(1.317, 0.954, z - side * 0.059, 0.12, 0.019, 0.027, alloy);
  }
  box(hall, 2.421, 0.94, 0.169, 0.326, 1.31, deep);
  for (const z of [0.649, 1.231]) box(hall, 2.417, z, 0.182, 0.245, 0.526, '#393a3c');
}

// Fine aggregate and uneven pigment, at a fixed texel density even on the narrow reveals.
function plaster({ paint, put }: Tools) {
  let seed = 845;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grain = paint(512, 512, (c) => {
    const data = c.createImageData(512, 512);
    const pixels = data.data;
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = pixels[i + 1] = pixels[i + 2] = 209 + 48 * random() - 32 * random();
      pixels[i + 3] = 255;
    }
    c.putImageData(data, 0, 0);
    for (let i = 0; i < 24000; i++) {
      const x = random() * 512,
        y = random() * 512;
      c.fillStyle = '#584d4336';
      c.fillRect(x, y, 2, 1 + random() * 2);
      c.fillStyle = '#fffee08c';
      c.fillRect(x - 0.5, y - 1.2, 2, 1);
    }
    for (let i = 0; i < 90; i++) {
      const x = random() * 512,
        y = random() * 512,
        r = 3 + random() * 44;
      const shadow = c.createRadialGradient(x, y, 0, x, y, r);
      shadow.addColorStop(0, '#4b3e3511');
      shadow.addColorStop(1, '#5a544600');
      c.fillStyle = shadow;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  const cache = new Map<number, T.MeshPhongMaterial>();
  return (x: number, y: number, z: number, w: number, h: number, d: number, color: number) => {
    if (!cache.has(color))
      cache.set(
        color,
        new T.MeshPhongMaterial({
          color,
          vertexColors: true,
          map: grain,
          bumpMap: grain,
          bumpScale: 0.005,
          shininess: 5,
          specular: 0x0e0c08,
        }),
      );
    const geometry = new T.BoxGeometry(w, h, d);
    const { uv, normal, position } = geometry.attributes;
    const tint = new T.BufferAttribute(new Float32Array(uv.count * 3), 3);
    for (let i = 0; i < uv.count; i++) {
      const u = normal.getX(i) ? d : w,
        v = normal.getY(i) ? d : h;
      uv.setXY(i, (x + uv.getX(i) * u) / 1.85, (y + uv.getY(i) * v) / 1.85);
      // Daylight falls off towards the back of the deep entrance reveal.
      const depth = Math.min(1, Math.max(0, (front - z - position.getZ(i)) / 0.48));
      const occlusion = 1 - depth * (normal.getY(i) < 0 ? 0.8 : 0.65);
      const contact = y + position.getY(i) < street + 0.05 ? 0.62 : 1;
      const brightness = occlusion * contact;
      tint.setXYZ(i, brightness, brightness, brightness);
    }
    geometry.setAttribute('color', tint);
    put(new T.Mesh(geometry, cache.get(color)), x, z, 0, y);
  };
}

function frontage(tools: Tools) {
  const { box, plane, paint } = tools;
  const block = plaster(tools);
  const peach = 0xf7bf99,
    grey = 0x94989c,
    sill = 0xe4d5bd;
  // The doorway is recessed behind the street wall. The office starts half a metre higher.
  for (const [lo, hi] of [
    [-4.6, -0.61],
    [0.61, 1.34],
    [5.3, 6.18],
  ]) {
    const x = (lo + hi) / 2,
      w = hi - lo;
    block(x, 2.01, front - 0.24, w, 4.59, 0.48, peach);
    block(x, -0.517, front - 0.226, w, 0.467, 0.503, grey);
    block(x, 1.201, front + 0.006, w, 0.021, 0.012, 0xe5a879);
  }
  block(0, 2.992, front - 0.241, 1.22, 2.626, 0.482, peach);
  block(3.32, 3.512, front - 0.24, 3.96, 1.585, 0.48, peach);
  block(3.32, -0.298, front - 0.241, 3.96, 0.88, 0.48, grey);
  block(3.32, 0.122, front - 0.22, 4.03, 0.059, 0.525, sill);
  block(3.32, 2.722, front - 0.22, 4.03, 0.064, 0.525, sill);
  block(0.794, 4.263, front - 0.184, 10.85, 0.165, 0.71, peach);
  for (const x of [-4.6, -1.13, -1.105, -0.696, 0.705, 1.165, 1.192, 5.44, 6.1])
    block(x, 2.017, front + 0.015, 0.019, 4.62, 0.036, peach);
  for (const x of [-4.61, 6.19]) {
    const side = Math.sign(x);
    block(side * 25.7, 2.06, 7.22, 0.7, 5.61, 4.16, 0xe3dfd1);
    block(x + side * 11, 2.06, front - 0.416, 22, 5.61, 0.7, 0xe3dfd1);
    block(x + side * 11, -0.43, front - 0.375, 22, 0.628, 0.738, grey);
    for (let j = 0; j < 6; j++) {
      const px = x + side * (2 + j * 3.4);
      box(px, 1.3, front - 0.06, 2.4, 2.3, 0.05, '#555953');
      for (let k = -7; k <= 7; k++)
        box(px + k * 0.154, 1.3, front - 0.005, 0.02, 2.28, 0.034, '#313939');
      block(px, 2.52, front - 0.04, 2.68, 0.135, 0.46, 0xf5f0de);
    }
  }
  const concrete = paint(512, 512, (c) => {
    let seed = 432;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    c.fillStyle = '#716e69';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        c.fillStyle = 'hsl(32 10% ' + (67 + rnd() * 13) + '%)';
        c.fillRect(i * 128 + 1, j * 128 + 1, 126, 126);
        c.fillStyle = '#70695855';
        for (let k = 0; k < 8; k++) c.fillRect(i * 128 + k * 16 + 4, j * 128 + 2, 1.8, 125);
      }
    for (let i = 0; i < 25000; i++) {
      c.fillStyle = rnd() > 0.5 ? '#38271a32' : '#ffffff53';
      c.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1 + rnd());
    }
  });
  concrete.wrapS = concrete.wrapT = T.RepeatWrapping;
  concrete.repeat.set(32, 2.6);
  const walk = new T.MeshLambertMaterial({ map: concrete });
  plane(0, street, 7.22, 52, 4.16, walk).rotation.x = -pi / 2;
  box(0, street - 0.075, 9.24, 52, 0.15, 0.123, '#a9a395');
  box(0, street + 0.003, 6.145, 52, 0.006, 0.296, '#c5974e');
  for (let i = -5; i <= 5; i++)
    box(0, street + 0.009, 6.145 + i * 0.026, 52, 0.01, 0.013, '#e7b966');
  for (let i = -22; i <= 22; i++)
    box(i * 0.31, street + 0.013, 6.145, 0.004, 0.006, 0.296, '#8e6533');
  // Darken the joint between the stucco and pavement.
  const shadow = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: paint(16, 128, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, '#332010a1');
      g.addColorStop(0.35, '#33201030');
      g.addColorStop(1, '#33201000');
      c.fillStyle = g;
      c.fillRect(0, 0, 16, 128);
    }),
  });
  plane(0, street + 0.003, front + 0.086, 20, 0.205, shadow).rotation.x = -pi / 2;
  // A soft patch of street shade crosses the sunlit render, above the footpath.
  const cast = paint(768, 768, (c) => {
    const g = c.createLinearGradient(0, 80, 60, 620);
    g.addColorStop(0, '#201c2e98');
    g.addColorStop(0.7, '#251c2c68');
    g.addColorStop(1, '#3423303a');
    c.filter = 'blur(3px)';
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(431, 0);
    c.lineTo(628, 244);
    c.lineTo(629, 329);
    c.lineTo(179, 338);
    c.lineTo(0, 484);
    c.fill();
    c.strokeStyle = '#23212d51';
    c.lineWidth = 4;
    for (const x of [141, 152, 529, 580]) {
      c.beginPath();
      c.moveTo(x, -12);
      c.lineTo(x + 438, 337);
      c.stroke();
    }
    const wires = c.createLinearGradient(0, 0, 768, 0);
    wires.addColorStop(0, '#2c203500');
    wires.addColorStop(0.46, '#2c203513');
    wires.addColorStop(0.89, '#2c203562');
    wires.addColorStop(1, '#2c203500');
    c.fillStyle = wires;
    for (const y of [209, 248, 286, 332]) c.fillRect(0, y, 768, 7);
  });
  plane(
    -1.72,
    2.148,
    front + 0.154,
    5.9,
    4.15,
    new T.MeshBasicMaterial({ map: cast, transparent: true, depthWrite: false }),
  );
  sign(tools);
  for (const [x, w] of [
    [1.04, 0.6],
    [5.49, 0.38],
  ])
    box(x, 1.49, gate - 0.07, w, 3, 0.05, '#f0ece4');
  storefront(tools);
}

function vestibule({ box, plane, put, paint, tiles, barrier }: Tools) {
  const wall = paint(768, 448, (c) => {
    const g = c.createLinearGradient(0, 0, 768, 0);
    for (const [a, b] of [
      [0, '#939187'],
      [0.12, '#ccc7bb'],
      [0.35, '#e9e3d8'],
      [0.52, '#dcd6cb'],
      [0.79, '#ddd8cc'],
      [1, '#aaa59a'],
    ] as const)
      g.addColorStop(a, b);
    c.fillStyle = g;
    c.fillRect(0, 0, 768, 448);
    const h = c.createLinearGradient(0, 0, 0, 448);
    h.addColorStop(0, '#57443270');
    h.addColorStop(0.16, '#57443200');
    h.addColorStop(0.55, '#62442500');
    h.addColorStop(0.8, '#60493722');
    h.addColorStop(1, '#4939296c');
    c.fillStyle = h;
    c.fillRect(0, 0, 768, 448);
    c.fillStyle = '#725e4a68';
    c.fillRect(0, 209, 768, 1.2);
    c.fillStyle = '#fff8e39c';
    c.fillRect(0, 210, 768, 1);
    let seed = 82;
    for (let j = 0; j < 23000; j++) {
      seed = (seed * 16807) % 2147483647;
      c.fillStyle = j % 2 ? '#5f422018' : '#fffeec36';
      c.fillRect(seed % 768, (seed >> 10) % 448, 1.1, 1.6);
    }
  });
  const plaster = new T.MeshLambertMaterial({ map: wall, color: 0xd7d4d2 });
  box(-hall, 0.933, gate / 2, 0.14, 3.13, gate, plaster);
  box(hall, -0.321, gate / 2, 0.14, 0.642, gate, plaster);
  box(hall, 0.93, 3.246, 0.163, 3.136, 3.271, plaster);
  for (let i = 0; i < 3; i++) {
    const z = 0.058 + i * 0.087;
    box(0.558 + i * 0.029, 1.244, z, 0.114, 2.488, 0.084, '#cdc7bd');
    barrier(0.56, z, 0.117, 0.083);
  }
  const slats = paint(64, 1024, (c) => {
    c.fillStyle = '#e8e4db';
    c.fillRect(0, 0, 64, 1024);
    for (let j = 0; j < 1024; j += 24) {
      c.fillStyle = '#9d9183';
      c.fillRect(0, j, 64, 1.4);
      c.fillStyle = '#fffef9';
      c.fillRect(0, j + 2, 64, 2);
    }
    const g = c.createLinearGradient(0, 0, 64, 0);
    for (const s of [0, 1]) g.addColorStop(s, '#35231155');
    g.addColorStop(0.5, '#35231100');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 1024);
  });
  plane(
    0,
    2.49,
    gate / 2,
    1.31,
    gate,
    new T.MeshBasicMaterial({ map: slats, color: 0xd0ceca }),
  ).rotation.x = pi / 2;
  box(0, 2.053, gate - 0.024, 1.239, 0.854, 0.114, '#dad4ca');
  const cord = '#423f3c';
  box(0, 2.322, 2.718, 0.009, 0.36, 0.009, cord);
  put(
    new T.Mesh(
      new T.CylinderGeometry(0.04, 0.147, 0.116, 32),
      new T.MeshPhongMaterial({ color: 0xc2c1b9 }),
    ),
    0,
    2.718,
    0,
    2.101,
  );
  const glow = new T.MeshBasicMaterial({ color: 0xf8ffff });
  put(new T.Mesh(new T.SphereGeometry(0.062, 20, 12), glow), 0, 2.718, 0, 2.016);
  const shade = new T.MeshBasicMaterial({
    map: paint(192, 192, (c) => {
      const g = c.createRadialGradient(96, 96, 1, 96, 96, 96);
      g.addColorStop(0, '#cdfffff2');
      g.addColorStop(0.3, '#bbfeff44');
      g.addColorStop(1, '#fdffff00');
      c.fillStyle = g;
      c.fillRect(0, 0, 192, 192);
    }),
    depthWrite: false,
    transparent: true,
    side: T.DoubleSide,
  });
  plane(0, 2.03, 2.718, 0.46, 0.46, shade);
  // The tiled landing changes height four times inside, then once at the sidewalk.
  const treads = tiles(1.22, 1.22);
  treads.color.setHex(0xd6cebd);
  const riser = tiles(1.22, 0.145);
  riser.map?.repeat.set(1, 0.1189);
  const inside = riser.clone();
  inside.color.setHex(0xb6aca0);
  const corner = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: paint(256, 64, (c) => {
      const g = c.createLinearGradient(0, 0, 256, 0);
      g.addColorStop(0, '#28180aca');
      g.addColorStop(0.22, '#28180a19');
      g.addColorStop(0.78, '#28180a19');
      g.addColorStop(1, '#28180aa1');
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 64);
      const edge = c.createLinearGradient(0, 0, 0, 64);
      edge.addColorStop(0, '#28180a83');
      edge.addColorStop(0.53, '#38231100');
      c.fillStyle = edge;
      c.fillRect(0, 0, 256, 64);
    }),
  });
  // Narrow contact shadows below the lip of each tiled step.
  const underLip = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: paint(256, 64, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, '#221807b5');
      g.addColorStop(0.32, '#46332119');
      g.addColorStop(0.77, '#46332100');
      g.addColorStop(1, '#39292450');
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 64);
    }),
  });
  for (const [i, end] of steps.entries()) {
    const start = steps[i - 1] ?? 0;
    const base = levels[i],
      rise = base - levels[i + 1],
      d = end - start;
    const w = i === 0 ? 1.36 : 1.22;
    const tile = i === 0 || i === 4 ? tiles(1.22, d) : treads;
    if (i === 0) tile.color.setHex(0xdbcebb);
    if (tile.map) tile.map.repeat.set(1, Math.max(1, Math.round(d / 0.305)) / 4);
    plane(0, base, end - d / 2, w, d, tile).rotation.x = -pi / 2;
    plane(0, base + 0.002, end - d / 2, 1.222, d, corner).rotation.x = -pi / 2;
    plane(0, base - rise / 2, end, 1.224, rise, i === 4 ? riser : inside);
    plane(0, base - rise / 2, end + 0.001, 1.224, rise, underLip);
    box(0, base - 0.007, end, 1.222, 0.014, 0.014, '#b9aa93');
    box(0, base - rise + 0.005, end, 1.222, 0.01, 0.014, '#72604f');
  }
  for (const x of [-0.59, 0.59])
    box(x, landing - 0.08, (threshold + front) / 2, 0.065, 0.16, threshold - front, '#a39b8a');
}
export function buildFront(tools: Tools) {
  frontage(tools);
  grilles(tools);
  vestibule(tools);
}
