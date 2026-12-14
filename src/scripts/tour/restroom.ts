import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Barrier } from './navigation';

type Point = [number, number, number];
type Brush = CanvasRenderingContext2D;
const PI = Math.PI;

function painted(width: number, height: number, draw: (ctx: Brush) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Keep the joint lines and the soft shadows under the sanitary ware in a
// single map per surface. The wall opposite the tube also catches its light.
function ceramic(side: 'floor' | 'back' | 'wall' | 'sink') {
  const floor = side === 'floor';
  const count = floor ? 6 : 15;
  const unit = floor ? 128 : 40;
  const w = unit * count,
    h = floor ? w : 14 * unit;
  let seed = 1531;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const map = painted(w, h, (c) => {
    c.fillStyle = floor ? '#655d55' : '#afa99f';
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += unit)
      for (let y = 0; y < h; y += unit) {
        const tint = Math.round(random() * (floor ? 14 : 6));
        const v = (floor ? 164 : 245) - tint;
        const seam = floor ? 1.5 : 0.75;
        const light = c.createLinearGradient(x, y, x + unit, y + unit);
        light.addColorStop(0, `rgb(${v},${v - 3},${v - 6})`);
        light.addColorStop(1, `rgb(${v - 10},${v - 12},${v - 16})`);
        c.fillStyle = light;
        c.fillRect(x + seam, y + seam, unit - seam, unit - seam);
        c.fillStyle = '#fffef959';
        c.fillRect(x + seam, y + seam, unit - seam, 1);
        c.fillRect(x + seam, y + seam, 1, unit - seam);
        if (side === 'sink' && y === 0) {
          const rise = unit * (0.4 + 0.12 * random());
          const reflected = c.createLinearGradient(x, rise - 10, x, rise + 12);
          reflected.addColorStop(0, '#ffffff00');
          reflected.addColorStop(0.45, '#ffffff22');
          reflected.addColorStop(0.52, '#ffffffea');
          reflected.addColorStop(0.6, '#ffffff33');
          reflected.addColorStop(1, '#ffffff00');
          c.fillStyle = reflected;
          c.fillRect(x + seam, 0, unit - seam, unit);
        }
      }
    if (floor) {
      // A few octaves of stone grain, feathered by canvas interpolation.
      const stone = document.createElement('canvas');
      const brush = stone.getContext('2d')!;
      c.globalAlpha = 0.133;
      for (const n of [19, 48, 150, 480]) {
        stone.width = stone.height = n;
        const data = brush.createImageData(n, n);
        for (let i = 0; i < data.data.length; i += 4) {
          const value = Math.round(random() * 170 + 55);
          data.data[i] = data.data[i + 1] = data.data[i + 2] = value;
          data.data[i + 3] = 255;
        }
        brush.putImageData(data, 0, 0);
        c.drawImage(stone, 0, 0, w, h);
      }
      c.globalAlpha = 1;
    }
    const shade = (x: number, y: number, rx: number, ry: number, a: number) => {
      c.save();
      c.translate(x * w, y * h);
      c.scale(rx * w, ry * h);
      const g = c.createRadialGradient(0, 0, 0.1, 0, 0, 1);
      g.addColorStop(0, 'rgba(28,21,17,' + a + ')');
      g.addColorStop(1, '#1c151100');
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    };
    if (floor) {
      for (const x of [0.352, 0.673, 0.13]) {
        shade(x, 0.146, 0.19, 0.26, 0.39);
        shade(x, 0.146, 0.096, 0.125, 0.71);
      }
      shade(0.94, 0.61, 0.19, 0.28, 0.36);
      shade(0.285, 0.835, 0.15, 0.34, 0.27);
    }
    if (side === 'back') {
      shade(0.38, 0.132, 0.16, 0.153, 0.3);
      shade(0.13, 0.9, 0.23, 0.23, 0.3);
      shade(0.352, 0.81, 0.185, 0.31, 0.38);
      shade(0.673, 0.889, 0.16, 0.19, 0.34);
    }
    if (side === 'sink') {
      shade(0.62, 0.701, 0.21, 0.2, 0.38);
      shade(0.611, 0.658, 0.14, 0.088, 0.38);
      shade(0.799, 0.562, 0.066, 0.033, 0.36);
    }
    for (const gradient of [
      c.createLinearGradient(0, 0, w, 0),
      c.createLinearGradient(0, 0, 0, h),
    ]) {
      gradient.addColorStop(0, floor ? '#2c1b1960' : '#3826201c');
      gradient.addColorStop(0.102, '#26171400');
      gradient.addColorStop(0.798, '#26171400');
      gradient.addColorStop(0.974, '#26171425');
      gradient.addColorStop(1, '#26171466');
      c.fillStyle = gradient;
      c.fillRect(0, 0, w, h);
    }
  });
  return new T.MeshPhongMaterial({
    map,
    specular: floor ? 0x282523 : 0x383635,
    shininess: floor ? 18 : 55,
  });
}

function notice(rows: string[]) {
  const map = painted(148, 190, (c) => {
    c.fillStyle = '#f7f7f1';
    c.fillRect(0, 0, 148, 190);
    c.fillStyle = '#252324';
    const size = 161 / rows.length;
    c.font = 'bold ' + size + 'px Arial';
    rows.forEach((s, i) => c.fillText(s, 9, 6 + (i + 1) * size, 130));
  });
  return new T.MeshLambertMaterial({ map });
}

export function createRestroom(): { group: T.Group; obstacles: Barrier[] } {
  const group = new T.Group();
  const obstacles: Barrier[] = [];
  const paint = (color: number, specular = 0x323232, shininess = 26) =>
    new T.MeshPhongMaterial({ color, specular, shininess });
  const porcelain = paint(0xf2efe5, 0x828282, 53),
    bone = paint(0xe4dfd0),
    black = paint(0x242222),
    chrome = paint(0x8e8980, 0xffffff, 42),
    worn = paint(0x73614b),
    silver = paint(0xc8c6c1, 0x939393),
    pipe = paint(0xcac6b9);
  const quad = new T.PlaneGeometry(),
    cube = new T.BoxGeometry(),
    circle = new T.CylinderGeometry(1, 1, 1, 20);
  function mesh(
    shape: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
  ) {
    const obj = new T.Mesh(shape, mat);
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    group.add(obj);
    return obj;
  }
  function box(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    round = 0,
  ) {
    if (!round) return mesh(cube, mat, x, y, z, w, h, d);
    return mesh(mergeVertices(new RoundedBoxGeometry(w, h, d, 2, round)), mat, x, y, z);
  }
  function tube(mat: T.Material, r: number, ...path: Point[]) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    return mesh(new T.TubeGeometry(curve, path.length * 3, r, 8), mat, 0, 0, 0);
  }
  function disc(mat: T.Material, x: number, y: number, z: number, r: number, h: number, rz = r) {
    return mesh(circle, mat, x, y, z, r, h, rz);
  }
  // Draw lathed cross sections from the foot upwards, turning in at the rim
  // so the inner surface of every bowl is also visible from the doorway.
  function profile(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    stretch: number,
    points: [number, number][],
  ) {
    const path = points.map(([r, height]) => new T.Vector2(r, height));
    return mesh(new T.LatheGeometry(path, 36), mat, x, y, z, 1, 1, stretch);
  }

  const walls = ceramic('wall');
  mesh(quad, ceramic('back'), 0, 1.075, -2.418, 2.29, 2.15);
  for (const sign of [-1, 1]) {
    mesh(
      quad,
      sign > 0 ? ceramic('sink') : walls,
      1.142 * sign,
      1.075,
      -1.25,
      2.345,
      2.15,
    ).rotation.y = (-sign * PI) / 2;
    const jamb = quad.clone();
    const uv = jamb.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.29);
    mesh(jamb, walls, 0.808 * sign, 1.075, -0.082, 0.674, 2.15).rotation.y = PI;
    box(pipe, sign * 1.141, 2.15, -1.25, 0.01, 0.012, 2.345);
  }
  mesh(quad, ceramic('floor'), 0, 0.006, -1.25, 2.31, 2.36).rotation.x = -PI / 2;
  box(pipe, 0, 2.15, -2.417, 2.29, 0.012, 0.01);
  box(worn, 0.01, 0.008, -0.853, 0.146, 0.005, 0.146);
  box(black, 0.01, 0.011, -0.853, 0.118, 0.003, 0.118);
  for (let i = -3; i <= 3; i++) box(chrome, 0.01 + i * 0.015, 0.014, -0.853, 0.007, 0.004, 0.118);

  // Timber door hinged on the left with fine vertical grooves on both faces.
  const door = new T.MeshPhongMaterial({
    map: painted(384, 768, (c) => {
      c.fillStyle = '#353332';
      c.fillRect(0, 0, 384, 768);
      for (let i = 0; i < 510; i++) {
        c.fillStyle = i % 2 ? '#ffffff08' : '#00000011';
        c.fillRect((i * 109) % 384, (i * 9) % 768, 0.8, 137 + (i % 7) * 36);
      }
      for (let x = 0; x < 384; x += 32) {
        c.fillStyle = '#151411';
        c.fillRect(x, 0, 2, 768);
        c.fillStyle = '#57524b';
        c.fillRect(x + 2, 0, 1, 768);
      }
    }),
    specular: 0x181818,
  });
  box(door, -0.509, 1.06, -0.538, 0.044, 2.075, 0.898);
  box(worn, -0.48, 0.97, -0.898, 0.022, 0.17, 0.04);
  tube(
    chrome,
    0.012,
    [-0.48, 1, -0.898],
    [-0.412, 1, -0.898],
    [-0.407, 1, -0.856],
    [-0.41, 1, -0.773],
  );
  obstacles.push({ x: -0.47, z: -0.54, w: 0.113, d: 0.91 });

  // Wall-mounted fluorescent tube and its end caps.
  box(pipe, -1.124, 2.247, -1.225, 0.043, 0.066, 1.222);
  const light = new T.MeshBasicMaterial({ color: 0xfffff6 });
  disc(light, -1.079, 2.243, -1.225, 0.019, 1.175).rotation.x = PI / 2;
  for (const z of [-1.82, -0.63]) box(silver, -1.092, 2.245, z, 0.07, 0.051, 0.026);

  const wc = -0.343,
    bidet = 0.396;
  profile(porcelain, wc, 0.007, -2.059, 1.44, [
    [0.125, 0],
    [0.129, 0.014],
    [0.121, 0.032],
    [0.107, 0.116],
    [0.11, 0.188],
    [0.134, 0.238],
    [0.169, 0.283],
    [0.184, 0.328],
    [0.189, 0.37],
    [0.183, 0.386],
    [0.157, 0.386],
    [0.146, 0.37],
    [0.144, 0.287],
    [0.113, 0.224],
    [0.066, 0.19],
    [0, 0.19],
  ]);
  box(porcelain, wc, 0.332, -2.303, 0.286, 0.116, 0.177, 0.045);
  disc(paint(0x939c96), wc, 0.212, -2.059, 0.089, 0.003, 0.127);
  tube(pipe, 0.038, [wc, 0.327, -2.32], [wc, 0.33, -2.405]);
  // Lid and raised seat, slightly leaned back on their hinges.
  const lid = disc(bone, wc, 0.613, -2.342, 0.19, 0.026, 0.222);
  lid.rotation.x = PI / 2 - 0.096;
  const seat = mesh(
    new T.TorusGeometry(0.164, 0.024, 10, 42),
    porcelain,
    wc,
    0.616,
    -2.306,
    1,
    1.2,
    0.56,
  );
  seat.rotation.x = -0.096;
  for (const sign of [-1, 1]) {
    box(chrome, wc + sign * 0.078, 0.403, -2.285, 0.036, 0.027, 0.058, 0.007);
    box(bone, wc + sign * 0.164, 0.612, -2.288, 0.025, 0.062, 0.017, 0.006);
  }
  obstacles.push({ x: wc, z: -2.105, w: 0.386, d: 0.65 });
  box(bone, wc, 1.936, -2.291, 0.407, 0.315, 0.242, 0.046);
  box(porcelain, wc, 2.091, -2.291, 0.422, 0.027, 0.253, 0.012);
  disc(pipe, wc, 1.753, -2.292, 0.051, 0.069);
  tube(
    pipe,
    0.028,
    [wc, 1.732, -2.293],
    [wc, 1.659, -2.295],
    [wc, 1.635, -2.382],
    [wc, 1.635, -2.408],
  );
  tube(
    chrome,
    0.009,
    [wc + 0.133, 2.072, -2.248],
    [wc + 0.26, 2.083, -2.31],
    [wc + 0.325, 2.063, -2.344],
    [wc + 0.338, 1.989, -2.414],
  );
  disc(chrome, wc + 0.164, 1.55, -2.239, 0.0024, 0.616);
  disc(bone, wc + 0.164, 1.227, -2.239, 0.007, 0.035);
  mesh(
    quad,
    notice([
      'Por favor, no tirar',
      'papel ni toallas',
      'en el inodoro.',
      'Usá el cesto.',
      '¡Muchas gracias!',
    ]),
    -0.744,
    1.423,
    -2.413,
    0.204,
    0.261,
  ).rotation.z = 0.038;
  mesh(
    quad,
    notice(['Tire', 'despacio', 'la', 'cadena,', 'por favor.']),
    0.049,
    1.408,
    -2.413,
    0.185,
    0.238,
  ).rotation.z = -0.03;
  box(bone, 0.033, 0.582, -2.383, 0.124, 0.093, 0.047, 0.012);
  tube(silver, 0.006, [-0.018, 0.585, -2.389], [-0.046, 0.585, -2.309], [0.09, 0.585, -2.305]);
  disc(porcelain, 0.026, 0.585, -2.303, 0.052, 0.105).rotation.z = PI / 2;
  disc(worn, 0.026, 0.585, -2.303, 0.016, 0.106).rotation.z = PI / 2;
  box(porcelain, 0.026, 0.532, -2.25, 0.103, 0.119, 0.002);
  disc(bone, -1.125, 0.773, -1.59, 0.103, 0.03).rotation.z = PI / 2;
  disc(porcelain, -1.082, 0.773, -1.59, 0.037, 0.083).rotation.z = PI / 2;

  profile(paint(0xbc5a22), -0.859, 0.007, -2.158, 1, [
    [0.118, 0],
    [0.154, 0.32],
    [0.15, 0.32],
  ]);
  profile(black, -0.859, 0.007, -2.158, 1, [
    [0.151, 0.208],
    [0.162, 0.277],
    [0.158, 0.338],
    [0.142, 0.348],
    [0.134, 0.302],
    [0.109, 0.11],
    [0, 0.11],
  ]);
  obstacles.push({ x: -0.859, z: -2.158, w: 0.32, d: 0.32 });

  function tap(x: number, y: number, z: number) {
    disc(chrome, x, y + 0.008, z, 0.033, 0.017);
    profile(black, x, y + 0.011, z, 1, [
      [0.029, 0],
      [0.026, 0.016],
      [0.016, 0.029],
      [0.012, 0.053],
      [0, 0.053],
    ]);
    disc(chrome, x, y + 0.073, z, 0.009, 0.037);
    for (const angle of [0, PI / 2]) {
      const piece = disc(chrome, x, y + 0.084, z, 0.0058, 0.066);
      piece.rotation.z = PI / 2;
      piece.rotation.x = angle;
    }
  }
  function drain(x: number, y: number, z: number) {
    disc(chrome, x, y + 0.002, z, 0.037, 0.004);
    disc(black, x, y + 0.005, z, 0.023, 0.003);
    box(silver, x, y + 0.009, z, 0.003, 0.003, 0.044);
  }
  profile(porcelain, bidet, 0.007, -2.069, 1.43, [
    [0.112, 0],
    [0.117, 0.012],
    [0.098, 0.06],
    [0.086, 0.169],
    [0.103, 0.197],
    [0.151, 0.235],
    [0.174, 0.276],
    [0.181, 0.325],
    [0.178, 0.371],
    [0.172, 0.385],
    [0.153, 0.384],
    [0.144, 0.375],
    [0.142, 0.334],
    [0.123, 0.291],
    [0.083, 0.263],
    [0, 0.263],
  ]);
  box(porcelain, bidet, 0.356, -2.276, 0.29, 0.074, 0.151, 0.036);
  drain(bidet, 0.271, -2.094);
  disc(chrome, bidet, 0.271, -1.988, 0.013, 0.014);
  for (const dx of [-0.093, 0, 0.093]) tap(bidet + dx, 0.392, -2.262);
  obstacles.push({ x: bidet, z: -2.104, w: 0.37, d: 0.62 });

  const sink = -0.999;
  tube(
    pipe,
    0.024,
    [0.932, 0.697, sink],
    [0.932, 0.379, sink],
    [0.976, 0.31, sink],
    [1.043, 0.376, sink],
    [1.141, 0.376, sink],
  );
  disc(pipe, 0.932, 0.533, sink, 0.033, 0.048);
  tube(
    chrome,
    0.011,
    [1.063, 0.704, sink + 0.092],
    [1.009, 0.567, sink + 0.135],
    [1.046, 0.423, sink + 0.136],
    [1.14, 0.412, sink + 0.129],
  );
  profile(porcelain, 0.926, 0.623, sink, 1.3, [
    [0, 0],
    [0.059, 0],
    [0.135, 0.039],
    [0.181, 0.087],
    [0.206, 0.153],
    [0.211, 0.187],
    [0.208, 0.204],
    [0.188, 0.205],
    [0.176, 0.192],
    [0.168, 0.145],
    [0.14, 0.101],
    [0.098, 0.069],
    [0.055, 0.059],
    [0, 0.059],
  ]);
  box(porcelain, 1.079, 0.786, sink, 0.133, 0.087, 0.429, 0.037);
  drain(0.948, 0.683, sink);
  for (const dz of [-0.132, 0.132]) tap(1.062, 0.828, sink + dz);
  disc(chrome, 1.067, 0.842, sink, 0.035, 0.032);
  tube(
    chrome,
    0.013,
    [1.067, 0.838, sink],
    [1.065, 0.959, sink],
    [1.003, 0.983, sink],
    [0.953, 0.959, sink],
    [0.95, 0.93, sink],
  );
  disc(silver, 0.95, 0.929, sink, 0.016, 0.023);
  box(porcelain, 1.094, 0.976, sink + 0.394, 0.102, 0.042, 0.168, 0.02);
  for (let i = -1; i <= 1; i++)
    box(pipe, 1.085, 0.997, sink + 0.394 + i * 0.036, 0.067, 0.004, 0.007);
  obstacles.push({ x: 0.933, z: sink, w: 0.436, d: 0.565 });
  return { group, obstacles };
}
