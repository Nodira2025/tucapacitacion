import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFurniture } from './furniture';
import type { Barrier } from './navigation';

const PI = Math.PI;
const frame = '#26324a',
  navy = '#0c2c75',
  white = '#fcfaf4';
type Brush = CanvasRenderingContext2D;
function paint(width: number, height: number, draw: (ctx: Brush) => void) {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  draw(el.getContext('2d')!);
  const map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function screen(map: T.Texture) {
  return new T.MeshBasicMaterial({ map });
}
function label(words: string, ink: string, bg: string, aspect: number) {
  return screen(
    paint(Math.round(240 * aspect), 240, (c) => {
      const w = c.canvas.width;
      c.fillStyle = bg;
      c.fillRect(0, 0, w, 240);
      c.font = 'bold 126px Arial';
      c.textAlign = 'center';
      c.fillStyle = ink;
      c.fillText(words, w / 2, 165, w * 0.9);
    }),
  );
}
function shade(width: number, height: number) {
  return paint(width, height, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#b9babb');
    sky.addColorStop(0.12, '#f5f3ed');
    sky.addColorStop(0.48, '#fffefa');
    sky.addColorStop(0.92, '#e4e0d9');
    sky.addColorStop(1, '#aca89f');
    c.fillStyle = sky;
    c.fillRect(0, 0, width, height);
    const sides = c.createLinearGradient(0, 0, width, 0);
    for (const edge of [0, 1]) {
      sides.addColorStop(edge, '#342a2944');
      sides.addColorStop(edge === 0 ? 0.07 : 0.93, '#342a2900');
    }
    c.fillStyle = sides;
    c.fillRect(0, 0, width, height);
  });
}
function tiles() {
  let seed = 41;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const texture = paint(1024, 1024, (c) => {
    const size = 256;
    for (let x = 0; x < 1024; x += size)
      for (let y = 0; y < 1024; y += size) {
        const shift = Math.floor(random() * 9);
        const g = c.createLinearGradient(x, y, x + size, y + size);
        g.addColorStop(0, 'rgb(' + (231 - shift) + ',' + (213 - shift) + ',' + (182 - shift) + ')');
        g.addColorStop(1, 'rgb(' + (244 - shift) + ',' + (228 - shift) + ',' + (196 - shift) + ')');
        c.fillStyle = g;
        c.fillRect(x, y, size, size);
        c.fillStyle = '#a7987f';
        c.fillRect(x, y, 2, size);
        c.fillRect(x, y, size, 2);
        c.fillStyle = '#fff6e3';
        c.fillRect(x + 2, y + 2, 1, size - 2);
        c.fillRect(x + 2, y + 2, size - 2, 1);
        c.fillStyle = '#64564122';
        for (let i = 0; i < 2350; i++)
          c.fillRect(x + size * random(), y + size * random(), random() * 2, 0.9);
      }
  });
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(14.8 / 1.8, 23.1 / 1.8);
  return new T.MeshPhongMaterial({ map: texture, shininess: 35, specular: 0x292621 });
}

// Static furniture shares geometries. Batch by material per room for frustum culling.
function batch(room: T.Group) {
  room.updateMatrixWorld(true);
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  room.traverse((child) => {
    if (!(child instanceof T.Mesh)) return;
    const g = child.geometry.clone().applyMatrix4(child.matrixWorld);
    if (!batches.has(child.material)) batches.set(child.material, []);
    batches.get(child.material)!.push(g);
  });
  room.clear();
  for (const [mat, shapes] of batches) {
    const g = shapes.length === 1 ? shapes[0] : mergeGeometries(shapes);
    room.add(new T.Mesh(g, mat));
    if (shapes.length > 1) shapes.forEach((s) => s.dispose());
  }
}

export async function buildInstitute(scene: T.Scene) {
  const loader = new T.TextureLoader();
  const [brand, inPerson, virtual] = await Promise.all(
    ['/logo.png', '/visita-3d/presenciales.webp', '/visita-3d/virtuales.webp'].map(async (url) => {
      const t = await loader.loadAsync(url);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 6;
      return screen(t);
    }),
  );
  const furniture = createFurniture();
  const obstacles: Barrier[] = [];
  const posters: T.Mesh[] = [];
  const mats = new Map<string, T.Material>();
  function material(value: string | T.Material) {
    if (typeof value !== 'string') return value;
    if (!mats.has(value)) mats.set(value, new T.MeshLambertMaterial({ color: value }));
    return mats.get(value)!;
  }
  const wallPaint = new T.MeshLambertMaterial({ map: shade(512, 256) });
  const boxShape = new T.BoxGeometry(),
    panelShape = new T.PlaneGeometry();
  const height = 3.22;
  let room = new T.Group();
  function barrier(x: number, z: number, w: number, d: number) {
    obstacles.push({ x, z, w, d });
  }
  function put(child: T.Object3D, x: number, z: number, angle = 0, y = 0) {
    child.position.set(x, y, z);
    child.rotation.y = angle;
    room.add(child);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: string | T.Material,
    angle = 0,
  ) {
    const o = new T.Mesh(boxShape, material(m));
    o.scale.set(w, h, d);
    put(o, x, z, angle, y);
    return o;
  }
  function plane(x: number, y: number, z: number, w: number, h: number, m: T.Material, angle = 0) {
    const o = new T.Mesh(panelShape, m);
    o.scale.set(w, h, 1);
    put(o, x, z, angle, y);
    return o;
  }
  function wall(x: number, z: number, w: number, d: number) {
    box(x, height / 2, z, w, height, d, wallPaint);
    box(x, 0.068, z, w + 0.018, 0.136, d + 0.018, '#b9aa95');
    box(x, height - 0.047, z, w + 0.025, 0.092, d + 0.025, '#d8d8d6');
    barrier(x, z, w, d);
  }
  function finish() {
    batch(room);
    scene.add(room);
    room = new T.Group();
  }
  function opening(x: number, z: number, width: number, alongZ = false) {
    const angle = alongZ ? PI / 2 : 0;
    box(x, 2.8, z, width + 0.08, 0.84, 0.16, '#eeefe9', angle);
    for (const sign of [-1, 1]) {
      const a = (width / 2) * sign;
      box(x + (alongZ ? 0 : a), 1.2, z + (alongZ ? a : 0), 0.078, 2.4, 0.215, navy, angle);
    }
    box(x, 2.39, z, width + 0.08, 0.095, 0.215, navy, angle);
  }
  const glow = new T.MeshBasicMaterial({ color: 0xfffef6 });
  const lampHalo = new T.MeshBasicMaterial({
    map: paint(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 5, 64, 64, 64);
      g.addColorStop(0, '#ffffffb8');
      g.addColorStop(1, '#ffffff00');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
    transparent: true,
    depthWrite: false,
  });
  function lamp(x: number, z: number) {
    box(x, height - 0.036, z, 1.22, 0.065, 0.48, '#d3d6d2');
    box(x, height - 0.071, z, 1.17, 0.018, 0.43, glow);
    plane(x, height - 0.012, z, 3, 1.9, lampHalo).rotation.x = PI / 2;
  }
  const darkShade = new T.MeshBasicMaterial({
    map: paint(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 9, 64, 64, 64);
      g.addColorStop(0, '#21170898');
      g.addColorStop(1, '#21170800');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
    transparent: true,
    depthWrite: false,
  });
  function footprint(x: number, z: number, w: number, d: number) {
    plane(x, 0.004, z, w, d, darkShade).rotation.x = -PI / 2;
  }
  const glass = screen(
    paint(512, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, '#c6e0f3');
      g.addColorStop(0.55, '#f9ffff');
      g.addColorStop(1, '#dce9e4');
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 512);
      c.fillStyle = '#829ebc33';
      for (let i = 0; i < 380; i += 14) c.fillRect(0, i, 512, 3);
      c.fillStyle = '#ffffff66';
      c.beginPath();
      c.moveTo(0, 512);
      c.lineTo(341, 0);
      c.lineTo(490, 0);
      c.lineTo(149, 512);
      c.fill();
    }),
  );
  function windowAt(x: number, z: number, side: number, rear = false) {
    const n = room.children.length;
    box(x, 1.8, z, 0.08, 1.65, 2.75, frame);
    plane(x + side * 0.046, 1.8, z, 2.64, 1.54, glass, (PI / 2) * side);
    box(x + side * 0.055, 1.8, z, 0.05, 1.56, 0.045, frame);
    box(x + side * 0.055, 2.29, z, 0.05, 0.045, 2.67, frame);
    box(x + side * 0.05, 0.954, z, 0.21, 0.052, 2.88, '#ecebe7');
    box(x + side * 0.05, 2.68, z, 0.14, 0.11, 2.86, '#ecebe7');
    if (rear)
      for (const obj of room.children.slice(n)) {
        obj.rotateY(PI / 2);
        const { x, z } = obj.position;
        obj.position.set(z, obj.position.y, 6.41 - x);
      }
  }
  // Tapered planter with arching leaves in different shades.
  function plant(x: number, z: number, size = 1) {
    const pot = new T.Mesh(new T.CylinderGeometry(0.26, 0.192, 0.56, 24), material('#e1ded6'));
    pot.scale.setScalar(size);
    put(pot, x, z, 0, 0.281 * size);
    const soil = new T.Mesh(new T.CylinderGeometry(0.245, 0.245, 0.024, 24), material('#432e20'));
    soil.scale.setScalar(size);
    put(soil, x, z, 0, 0.558 * size);
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4,
        spread = 0.23 + (i % 6) * 0.061;
      const g = new T.PlaneGeometry(1, 1, 2, 9),
        p = g.getAttribute('position');
      for (let j = 0; j < p.count; j++) {
        const t = p.getY(j) + 0.5,
          u = p.getX(j);
        p.setXYZ(
          j,
          u * 0.19 * Math.sin(PI * t) ** 0.68,
          0.55 + (1.52 - spread) * t - 0.44 * t * t * t,
          spread * t * t + Math.abs(u) * 0.05,
        );
      }
      g.computeVertexNormals();
      const mat = material(['#29633b', '#427b3c', '#244d2d', '#75a34b'][i % 4]);
      mat.side = T.DoubleSide;
      const leaf = new T.Mesh(g, mat);
      leaf.scale.setScalar(size);
      put(leaf, x, z, a);
    }
    footprint(x, z, 0.95 * size, 0.95 * size);
    barrier(x, z, 0.46 * size, 0.46 * size);
  }
  const floor = plane(0, 0, -4.95, 14.8, 23.1, tiles());
  floor.rotation.x = -PI / 2;
  box(0, height + 0.05, -4.95, 14.8, 0.1, 23.1, '#fffefb');
  const hemi = new T.HemisphereLight(0xfffdf9, 0xe2e2ee, 2.12);
  const sun = new T.DirectionalLight(0xfff6e4, 1.48);
  sun.position.set(-3, 6, 4);
  const fill = new T.DirectionalLight(0xe8f4ff, 0.55);
  fill.position.set(5, 1, -2);
  scene.add(hemi, sun, fill);
  finish();

  // Entrance and visitors' reception.
  wall(0, 6.53, 9.26, 0.14);
  for (const side of [-1, 1]) {
    wall(side * 4.6, 3.3, 0.14, 6.6);
    wall(side * 4.29, 0, 6.1, 0.15);
  }
  opening(0, 0, 2.5);
  plane(0, 2.75, 0.094, 1.64, 0.35, label('AULAS   ↑', white, navy, 4.7));
  plane(0, 2.75, -0.094, 1.89, 0.35, label('SECRETARÍA', white, navy, 5.4), PI);
  windowAt(4.48, 3.81, -1);
  windowAt(-4.48, 4.06, 1);
  windowAt(0, 0, 1, true);
  for (const side of [-1, 1]) {
    lamp(side * 2.19, 1.67);
    lamp(side * 2.19, 4.85);
  }
  box(-2.95, 1.58, 0.1, 3.1, 3.15, 0.04, '#906444');
  for (let i = 0; i < 29; i++)
    box(
      -4.448 + i * 0.107,
      1.58,
      0.151,
      0.072,
      3.12,
      0.077,
      ['#d19c68', '#edbc8d', '#dca675'][i % 3],
    );
  box(-2.95, 1.97, 0.215, 2.65, 1.11, 0.09, white);
  const logo = brand.clone();
  logo.transparent = true;
  plane(-2.95, 1.97, 0.265, 2.32, 0.75, logo);
  plane(-2.95, 1.19, 0.199, 1.72, 0.26, label('SECRETARÍA', white, navy, 6.6));
  put(furniture.receptionDesk(), -2.39, 2.24, PI);
  put(furniture.eamesChair(), -2.37, 1.49);
  barrier(-2.39, 1.94, 1.64, 1.34);
  put(furniture.eamesChair(), -1.95, 3.08, PI + 0.46);
  barrier(-1.95, 3.08, 0.54, 0.54);
  put(furniture.receptionDesk(), -3.26, 4.07, -PI / 2);
  put(furniture.eamesChair(), -4, 4.07, PI / 2);
  barrier(-3.57, 4.07, 1.37, 1.64);
  plant(-4, 0.89, 1.15);
  plant(-1.16, 2.06, 0.89);
  for (let i = 0; i < 4; i++) put(furniture.waitingChair(), 4.06, 2.26 + i * 0.78, -PI / 2);
  barrier(4.06, 3.43, 0.64, 3.07);
  plant(4, 5.68, 1.12);
  for (const [i, art] of [inPerson, virtual].entries()) {
    const x = 1.95 + i * 1.19,
      z = 0.99 + i * 0.36,
      a = -0.21 - i * 0.17;
    const w = 0.985,
      h = (w * 190) / 90;
    box(x, 1.174, z, w, h, 0.044, frame, a);
    const poster = plane(x + Math.sin(a) * 0.026, 1.174, z + Math.cos(a) * 0.026, w, h, art, a);
    poster.userData.prompt = i ? 'Cursos virtuales' : 'Cursos presenciales';
    scene.add(poster);
    posters.push(poster);
    box(x, 1.18 + h / 2, z, w + 0.034, 0.031, 0.067, '#b4b4b4', a);
    box(x, 0.092, z, w + 0.06, 0.152, 0.149, '#a0a3a9', a);
    box(x, 0.019, z, 0.55, 0.039, 0.4, '#81858b', a);
    footprint(x, z, 1.63, 0.93);
    barrier(x, z, 1, 0.53);
  }
  finish();

  // Hallway and doors, with clearance to walk between rows of desks.
  for (const side of [-1, 1]) {
    wall(7.33 * side, -7, 0.14, 14);
    for (const back of [0, -7]) {
      wall(4.29 * side, back - 7, 6.1, 0.15);
      wall(1.25 * side, back - 0.21, 0.15, 0.42);
      wall(1.25 * side, back - 4.41, 0.15, 5.18);
      opening(1.25 * side, back - 1.12, 1.4, true);
      const number = 1 + (side === 1 ? 1 : 0) + (back === 0 ? 0 : 2);
      const plaque = label('AULA ' + number, white, navy, 3.6);
      plane(1.15 * side, 2.72, back - 1.12, 1.18, 0.33, plaque, (-side * PI) / 2);
      plane(1.35 * side, 2.72, back - 1.12, 1.18, 0.33, plaque, (side * PI) / 2);
      box(side * 0.93, 2.26, back - 1.94, 0.65, 0.47, 0.07, navy);
      plane(side * 0.93, 2.26, back - 1.9, 0.59, 0.42, label(String(number), white, navy, 1.4));
      plane(
        side * 0.93,
        2.26,
        back - 1.98,
        0.59,
        0.42,
        label(String(number), white, navy, 1.4),
        PI,
      );
      lamp(0, back + (side === 1 ? -2 : -5.41));
    }
  }
  finish();

  const tv = screen(
    paint(896, 504, (c) => {
      const g = c.createLinearGradient(0, 0, 896, 504);
      g.addColorStop(0, '#051435');
      g.addColorStop(1, '#2a4eaa');
      c.fillStyle = g;
      c.fillRect(0, 0, 896, 504);
      c.fillStyle = white;
      c.font = 'bold 56px Arial';
      c.fillText('Tu Capacitación', 53, 106);
      c.font = '29px Arial';
      c.fillText('Aula digital', 54, 159);
      ['#d73e58', '#3f97cb', '#7358c0', '#ec8954', '#3aafa5'].forEach((color, i) => {
        c.fillStyle = color;
        c.fillRect(48 + i * 161, 236, 148, 110);
        c.fillStyle = 'white';
        c.font = '51px Arial';
        c.textAlign = 'center';
        c.fillText(['▶', '▤', '✎', '☀', '♪'][i], 121 + i * 161, 311);
        c.fillStyle = '#c3dafa44';
        c.fillRect(48 + i * 161, 373, 134, 9);
      });
    }),
  );
  const silver = '#9da4ae';
  for (const [i, side] of [-1, 1, -1, 1].entries()) {
    const back = i < 2 ? 0 : -7,
      cx = side * 4.29,
      front = back - 6.84;
    for (const off of [-1.36, 1.36]) {
      for (const z of [-2.5, -3.78, -5.06]) {
        const x = cx + off;
        put(furniture.studentDesk(), x, back + z);
        for (const u of [-0.414, 0.414]) put(furniture.blackChair(), x + u, back + z + 0.53, PI);
        barrier(x, back + z + 0.238, 1.67, 1.13);
        footprint(x, back + z + 0.19, 3.14, 1.98);
      }
      lamp(cx + off, back - 2.28);
      lamp(cx + off, back - 5.38);
    }
    windowAt(side * 7.21, back - 2, -side);
    windowAt(side * 7.21, back - 5.15, -side);
    put(furniture.teacherDesk(), cx - 1.74, back - 6.07, PI);
    put(furniture.blackChair(), cx - 1.74, back - 6.63);
    barrier(cx - 1.74, back - 6.27, 1.48, 1.12);
    box(cx - 1.71, 1.79, front, 1.57, 0.926, 0.124, '#14171f');
    plane(cx - 1.71, 1.79, front + 0.064, 1.496, 0.842, tv);
    put(furniture.wallFan(), cx - 1.71, front, 0, 2.73);
    const board = screen(
      paint(1280, 580, (c) => {
        const grad = c.createLinearGradient(300, 0, 600, 580);
        grad.addColorStop(0, '#f6f9f6');
        grad.addColorStop(0.48, '#ffffff');
        grad.addColorStop(1, '#eff3ed');
        c.fillStyle = grad;
        c.fillRect(0, 0, 1280, 580);
        c.fillStyle = '#385a95';
        c.font = 'italic 63px cursive';
        c.fillText('¡Bienvenidos al aula ' + (i + 1) + '!', 68, 125);
        c.fillStyle = '#ef6467';
        c.fillRect(68, 148, 632, 4);
        c.font = 'italic 41px cursive';
        c.fillStyle = '#4c5a64';
        ['01   Presentación', '02   Práctica en equipo', '03   Consultas'].forEach((t, j) =>
          c.fillText(t, 98, 252 + j * 93),
        );
        c.lineWidth = 6;
        c.strokeStyle = '#407ba7';
        c.beginPath();
        c.moveTo(792, 347);
        c.lineTo(961, 246);
        c.lineTo(1107, 389);
        c.closePath();
        c.stroke();
        for (const [x, y, color] of [
          [792, 347, '#e87872'],
          [961, 246, '#79b2c6'],
          [1107, 389, '#eba551'],
        ] as const) {
          c.fillStyle = color;
          c.beginPath();
          c.arc(x, y, 46, 0, PI * 2);
          c.fill();
        }
      }),
    );
    box(cx + 0.96, 1.72, front, 2.92, 1.36, 0.075, silver);
    plane(cx + 0.96, 1.72, front + 0.039, 2.862, 1.298, board);
    box(cx + 0.96, 1.04, front + 0.063, 2.9, 0.026, 0.1, silver);
    box(cx + 1.98, 1.085, front + 0.076, 0.169, 0.055, 0.058, frame);
    box(cx + 0.42, 1.071, front + 0.07, 0.146, 0.024, 0.025, '#344bab');
    plane(cx, 1.78, back - 0.086, 1.44, 0.47, logo, PI);
    finish();
  }

  // Restroom with a hand basin and WC.
  for (const side of [-1, 1]) {
    wall(0.972 * side, -14, 0.557, 0.15);
    wall(1.25 * side, -15.25, 0.15, 2.5);
  }
  wall(0, -16.42, 2.53, 0.16);
  opening(0, -14, 1.39);
  lamp(0, -15.21);
  plane(0, 2.74, -13.91, 1.05, 0.31, label('BAÑO', white, navy, 3.39));
  const ceramic = screen(
    paint(640, 640, (c) => {
      c.fillStyle = '#dfded8';
      c.fillRect(0, 0, 640, 640);
      c.fillStyle = '#f8f6f3';
      for (let n = 0; n < 8; n++)
        for (let j = 0; j < 8; j++) c.fillRect(j * 80 + 1, n * 80 + 1, 78, 78);
    }),
  );
  plane(0, 1.28, -16.33, 2.38, 2.56, ceramic);
  box(-0.55, 0.46, -16, 0.91, 0.9, 0.52, '#baa085');
  box(-0.55, 0.91, -16, 0.99, 0.089, 0.59, white);
  box(-0.55, 0.964, -16, 0.64, 0.025, 0.36, '#adb5bb');
  box(-0.55, 1.06, -16.234, 0.05, 0.24, 0.051, silver);
  box(-0.55, 1.18, -16.14, 0.05, 0.045, 0.22, silver);
  box(-0.55, 1.75, -16.296, 0.79, 0.94, 0.045, frame);
  plane(-0.55, 1.75, -16.266, 0.724, 0.873, glass);
  barrier(-0.55, -15.99, 0.99, 0.63);
  box(0.59, 0.605, -16.166, 0.48, 0.398, 0.228, white);
  box(0.59, 0.827, -16.166, 0.49, 0.038, 0.24, white);
  box(0.59, 0.846, -16.166, 0.087, 0.019, 0.05, silver);
  const base = new T.Mesh(new T.CylinderGeometry(0.226, 0.15, 0.412, 24), material(white));
  base.scale.z = 1.25;
  put(base, 0.59, -15.861, 0, 0.206);
  const lid = new T.Mesh(new T.CylinderGeometry(0.237, 0.237, 0.057, 24), material('#e3e3e3'));
  lid.scale.z = 1.29;
  put(lid, 0.59, -15.86, 0, 0.442);
  footprint(0.59, -15.941, 1, 1.18);
  barrier(0.59, -15.96, 0.49, 0.87);
  box(1.1, 1.41, -15.2, 0.082, 0.031, 0.48, silver);
  box(1.06, 1.16, -15.2, 0.043, 0.5, 0.4, '#85adbe');
  finish();
  return { obstacles, posters };
}
