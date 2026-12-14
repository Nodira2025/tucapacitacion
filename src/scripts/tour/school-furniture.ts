import {
  AddOperation,
  BoxGeometry,
  CanvasTexture,
  CubeTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshPhongMaterial,
  QuadraticBezierCurve3,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

type Point = [number, number, number];
const sides = [-1, 1];
const top = 0.76;
const seat = 0.46;

// Low-frequency reflections of cream tile, walls and ceiling. One small cube
// map lets the highlights move with the camera without rendering a second view.
function reflectedLight() {
  const faces = Array.from({ length: 6 }, (_, side) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    if (side === 2 || side === 3) {
      const light = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      light.addColorStop(0, side === 2 ? '#eeeae4' : '#2b2722');
      light.addColorStop(1, side === 2 ? '#9f9d99' : '#5a5146');
      ctx.fillStyle = light;
    } else {
      const light = ctx.createLinearGradient(0, 0, 0, 64);
      light.addColorStop(0, '#9f9d99');
      light.addColorStop(0.18, '#bbb8b2');
      light.addColorStop(0.35, '#827f7f');
      light.addColorStop(0.49, '#4a4747');
      light.addColorStop(0.63, '#292729');
      light.addColorStop(1, '#5a5146');
      ctx.fillStyle = light;
    }
    ctx.fillRect(0, 0, 64, 64);
    return canvas;
  });
  const map = new CubeTexture(faces);
  map.colorSpace = SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

// Directional grain and fine scuffs in dark melamine. Keep the same texture
// across desks, mirroring individual UVs rather than making more materials.
function grain() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 256;
  const c = canvas.getContext('2d')!;
  let seed = 429;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const data = c.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < data.data.length; i += 4) {
    const value = 182 + random() * 66;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = value;
    data.data[i + 3] = 255;
  }
  c.putImageData(data, 0, 0);
  for (let i = 0; i < 1450; i++) {
    c.fillStyle = random() < 0.5 ? '#1916140f' : '#fffdfa29';
    c.fillRect(random() * 730 - 100, random() * 256, 12 + random() * 118, 0.35 + random() * 0.65);
  }
  for (let i = 0; i < 36; i++) {
    const x = random() * 640,
      y = random() * 256;
    c.strokeStyle = '#fffbef8a';
    c.lineWidth = 0.45;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + random() * 37 - 18, y + random() * 14 - 7);
    c.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 4;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

// Eight sides give welded box tube a small highlight along each painted
// edge. The long axis is Y, shared by upright legs and horizontal rails.
function squareTube() {
  const tube = new CylinderGeometry(1, 1, 1, 8, 1, true).rotateY(Math.PI / 8);
  const p = tube.getAttribute('position'),
    n = tube.getAttribute('normal');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    const a = Math.abs(x) > Math.abs(z);
    p.setXYZ(i, Math.sign(x) * (a ? 0.5 : 0.434), p.getY(i), Math.sign(z) * (a ? 0.434 : 0.5));
    n.setXYZ(i, Math.sign(x) * (a ? 0.997 : 0.077), 0, Math.sign(z) * (a ? 0.077 : 0.997));
  }
  return tube;
}

export function createSchoolFurniture() {
  const light = { envMap: reflectedLight(), combine: AddOperation } as const;
  const steel = new MeshPhongMaterial({
    ...light,
    reflectivity: 0.079,
    color: 0x141315,
    specular: 0x686767,
    shininess: 66,
  });
  const vinyl = new MeshPhongMaterial({
    ...light,
    reflectivity: 0.047,
    color: 0x1d1b1c,
    specular: 0x434142,
    shininess: 35,
  });
  const black = new MeshPhongMaterial({ color: 0x141415, specular: 0x151515, shininess: 15 });
  const surface = grain();
  const melamine = new MeshPhongMaterial({
    ...light,
    reflectivity: 0.034,
    map: surface,
    specularMap: surface,
    color: 0x29282a,
    specular: 0x34322f,
    shininess: 25,
  });
  const laminate = new MeshPhongMaterial({ color: 0xf0eee8, specular: 0x343230, shininess: 32 });
  const edge = new MeshPhongMaterial({ color: 0xb69e80 });
  const cube = new BoxGeometry();
  const section = squareTube();
  const tube = new CylinderGeometry(1, 1, 1, 8, 1, true);
  const foot = new CylinderGeometry(1, 1, 1, 8);
  const up = new Vector3(0, 1, 0);

  function part(
    g: Group,
    shape: BufferGeometry,
    mat: MeshPhongMaterial,
    x: number,
    y: number,
    z: number,
  ) {
    const m = new Mesh(shape, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  }
  function bar(
    g: Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat = steel,
  ) {
    const bar = part(g, mat === steel ? section : cube, mat, x, y, z);
    if (mat === steel && w > h && w > d) {
      bar.rotation.z = Math.PI / 2;
      bar.scale.set(h, w, d);
    } else if (mat === steel && d > h) {
      bar.rotation.x = Math.PI / 2;
      bar.scale.set(w, d, h);
    } else bar.scale.set(w, h, d);
  }
  function rod(g: Group, a: Point, b: Point, r: number, cap = false) {
    const delta = new Vector3(...b).sub(new Vector3(...a));
    const m = part(g, cap ? foot : tube, cap ? black : steel, 0, 0, 0);
    m.position.set(...a).addScaledVector(delta, 0.5);
    m.scale.set(r, delta.length(), r);
    m.quaternion.setFromUnitVectors(up, delta.normalize());
  }
  function bend(g: Group, a: Point, b: Point, c: Point, r: number) {
    const path = new QuadraticBezierCurve3(new Vector3(...a), new Vector3(...b), new Vector3(...c));
    part(g, new TubeGeometry(path, 4, r, 6), steel, 0, 0, 0);
  }

  // Square welded frames on the long black benches. White desks have a
  // thinner exposed laminate edge, tubular ends and an open wire book rack.
  let deskNumber = 0;
  function table(width: number, white = false, depth = 0.64) {
    const g = new Group();
    const x = width / 2 - 0.043;
    const z = depth / 2 - 0.046;
    const thickness = white ? 0.006 : 0.025;
    const base = top - (white ? 0.019 : thickness);
    const board = mergeVertices(new RoundedBoxGeometry(width, thickness, depth, 1, 0.003));
    const variant = deskNumber++;
    const uv = board.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      if (variant & 1) uv.setX(i, 1 - uv.getX(i));
      if (variant & 2) uv.setY(i, 1 - uv.getY(i));
    }
    part(g, board, white ? laminate : melamine, 0, top - thickness / 2, 0);
    if (white) bar(g, 0, base + 0.0065, 0, width - 0.002, 0.013, depth - 0.002, edge);
    for (const s of sides) {
      for (const t of sides) {
        if (white) {
          rod(g, [x * s, 0.012, z * t], [x * s, base - 0.062, z * t], 0.013);
          bend(
            g,
            [x * s, base - 0.062, z * t],
            [x * s, base - 0.013, z * t],
            [x * s, base - 0.013, (z - 0.05) * t],
            0.013,
          );
          rod(g, [x * s, 0, z * t], [x * s, 0.021, z * t], 0.015, true);
        } else {
          bar(g, x * s, base / 2 + 0.004, z * t, 0.03, base - 0.008, 0.03);
          bar(g, x * s, 0.009, z * t, 0.034, 0.018, 0.034, black);
        }
      }
      if (white) {
        rod(g, [x * s, base - 0.013, -z + 0.05], [x * s, base - 0.013, z - 0.05], 0.013);
        rod(g, [x * s, 0.62, -z], [x * s, 0.62, z], 0.008);
        rod(g, [x * s, 0.18, -z], [x * s, 0.18, z], 0.01);
      } else {
        bar(g, x * s, base - 0.016, 0, 0.025, 0.032, z * 2);
        bar(g, x * s, 0.18, 0, 0.024, 0.024, z * 2);
      }
      bar(g, 0, base - 0.015, z * s, 2 * x, 0.03, 0.019);
    }
    if (white) {
      for (let i = -3; i <= 3; i++) {
        const offset = i * z * 0.29;
        rod(g, [-x, 0.628, offset], [x, 0.628, offset], 0.0045);
      }
      rod(g, [0, 0.62, -z], [0, 0.62, z], 0.006);
      rod(g, [-x, 0.18, -z], [x, 0.18, -z], 0.01);
    } else bar(g, 0, 0.18, -z, x * 2, 0.024, 0.024);
    return g;
  }

  // Build a single chair template. Clones share its indexed geometries and
  // materials until the room is batched, including the rounded vinyl pads.
  const model = new Group();
  const cushion = mergeVertices(new RoundedBoxGeometry(0.438, 0.049, 0.4, 2, 0.023));
  // Seats narrow slightly under the backrest and slope down towards it.
  const pad = cushion.getAttribute('position');
  for (let i = 0; i < pad.count; i++) {
    const z = pad.getZ(i);
    pad.setX(i, pad.getX(i) * (0.969 - 0.155 * z));
    if (pad.getY(i) > 0) pad.setY(i, pad.getY(i) - 0.021 * (z + 0.2));
  }
  cushion.computeVertexNormals();
  part(model, cushion, vinyl, 0, seat - 0.0245, -0.036);
  bar(model, 0, 0.409, -0.036, 0.397, 0.012, 0.364, black);
  for (const s of sides) {
    const x = 0.195 * s;
    for (const t of sides) {
      const z = 0.219 * t;
      rod(model, [0.204 * s, 0.01, z], [x, 0.398, 0.163 * t], 0.012);
      rod(model, [0.204 * s, 0, z], [0.204 * s, 0.02, z], 0.014, true);
    }
    rod(model, [x, 0.399, -0.164], [x, 0.399, 0.126], 0.012);
    bend(model, [x, 0.399, 0.126], [x, 0.399, 0.185], [x, 0.461, 0.185], 0.012);
    rod(model, [x, 0.461, 0.185], [x, 0.762, 0.219], 0.012);
    bend(model, [x, 0.762, 0.219], [x, 0.815, 0.225], [s * 0.14, 0.815, 0.225], 0.012);
    rod(model, [-0.195, 0.397, 0.143 * s], [0.195, 0.397, 0.143 * s], 0.01);
  }
  rod(model, [-0.14, 0.815, 0.225], [0.14, 0.815, 0.225], 0.012);
  for (const y of [0.557, 0.625, 0.74]) {
    const z = 0.185 + (y - 0.461) * 0.113;
    bend(model, [-0.195, y, z], [0, y, z + 0.043], [0.195, y, z], 0.008);
  }
  const back = mergeVertices(new RoundedBoxGeometry(0.36, 0.105, 0.035, 2, 0.017));
  part(model, back, vinyl, 0, 0.744, 0.202).rotation.x = 0.113;

  const chair = () => model.clone();
  return { table, chair };
}
