import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFurniture } from './furniture';
import { createSalon } from './salon';
import { createWorkshop } from './workshop';
import {
  hall,
  depth,
  center,
  receptionDepth,
  entranceZ,
  rooms,
  bathroomBack,
  corridorEnd,
  places,
} from './places';
import type { Barrier } from './navigation';

const PI = Math.PI;
const frame = '#26324a',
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
function tiles(width: number, length: number) {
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
  texture.repeat.set(width / 1.8, length / 1.8);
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
  const height = 3;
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
  const outside = hall + depth;
  const midZ = (receptionDepth + corridorEnd) / 2;
  const length = receptionDepth - corridorEnd;
  const span = outside + hall;
  const floor = plane(depth / 2, 0, midZ, span, length, tiles(span, length));
  floor.rotation.x = -PI / 2;
  box(depth / 2, height + 0.05, midZ, span, 0.1, length, '#fffefb');
  const hemi = new T.HemisphereLight(0xfffdf9, 0xe2e2ee, 2.12);
  const sun = new T.DirectionalLight(0xfff6e4, 1.48);
  sun.position.set(-3, 6, 4);
  const fill = new T.DirectionalLight(0xe8f4ff, 0.55);
  fill.position.set(5, 1, -2);
  scene.add(hemi, sun, fill);
  wall(-hall, midZ, 0.14, length);
  wall(outside, receptionDepth / 2, 0.14, receptionDepth);
  wall(center, 0, depth, 0.14);
  wall(0, corridorEnd, hall * 2, 0.14);
  finish();

  const doorPaint = '#e1dfd8';
  const logo = brand.clone();
  logo.transparent = true;
  // The visitor starts on the threshold, looking through the open building door.
  wall(center, receptionDepth, depth, 0.14);
  const entry = receptionDepth;
  const landing = entranceZ - entry + 0.56;
  const doorMetal = '#63666b',
    doorEdge = '#cccac4';
  wall(-hall, entry + landing / 2, 0.14, landing);
  wall(hall, entry + landing / 2, 0.14, landing);
  box(0, -0.04, entry + landing / 2, 1.36, 0.08, landing, '#d2c8bc');
  box(0, height + 0.05, entry + landing / 2, 1.36, 0.1, landing, '#fffefb');
  box(0, height / 2, entry + landing, 1.36, height, 0.08, glow);
  for (const s of [-1, 1]) {
    box(s * 0.578, 1.14, entry, 0.09, 2.28, 0.155, doorMetal);
    box(s * 0.54, 1.14, entry, 0.016, 2.28, 0.174, doorEdge);
    barrier(s * 0.578, entry, 0.09, 0.155);
  }
  box(0, 2.62, entry, 1.29, 0.77, 0.14, '#edeae6');
  box(0, 2.24, entry, 1.22, 0.08, 0.175, doorMetal);
  box(0, 0.01, entry, 1.08, 0.02, 0.156, doorEdge);
  // Open leaf along the left wall with a pull handle on the inner face.
  box(-0.54, 1.105, entry - 0.62, 0.056, 2.18, 1.07, '#ecece8');
  box(-0.51, 1.105, entry - 1.13, 0.018, 2.18, 0.042, doorMetal);
  box(-0.46, 1.07, entry - 1.02, 0.031, 0.49, 0.033, doorMetal);
  for (const y of [0.87, 1.27]) box(-0.482, y, entry - 1.02, 0.056, 0.022, 0.026, doorMetal);
  barrier(-0.533, entry - 0.62, 0.12, 1.07);
  plane(0, 2.53, entry - 0.078, 0.68, 0.19, label('SALIDA', white, '#286944', 3.58), PI);
  plane(-hall + 0.072, 1.59, entry - 2.5, 1.63, 0.53, logo, PI / 2);
  box(0, 0.009, entry - 0.676, 0.9, 0.018, 0.72, '#565452');
  for (let i = 0; i < 23; i++)
    box(0, 0.019, entry - 0.355 - i * 0.029, 0.87, 0.002, 0.006, '#75716b');
  finish();

  // Reception now has a separate entrance, matching the classrooms.
  lamp(1.94, 1.39);
  lamp(4.29, 1.39);
  lamp(3.16, 3.83);
  plane(2.39, 2.025, 0.076, 2.23, 0.724, logo);
  plane(2.39, 1.385, 0.076, 1.26, 0.195, label('SECRETARÍA', frame, white, 6.5));
  put(furniture.receptionDesk(), 2.45, 1.41, PI);
  put(furniture.eamesChair(), 2.45, 0.68);
  barrier(2.45, 1.08, 1.64, 1.4);
  put(furniture.eamesChair(), 2.82, 2.22, PI + 0.34);
  barrier(2.82, 2.22, 0.54, 0.54);
  put(furniture.receptionDesk(), 4.54, 3.41, PI / 2);
  put(furniture.eamesChair(), 5.27, 3.41, -PI / 2);
  barrier(4.87, 3.41, 1.41, 1.65);
  for (let i = 0; i < 4; i++) put(furniture.waitingChair(), 1.1, 0.56 + i * 0.75, PI / 2);
  barrier(1.1, 1.685, 0.64, 2.95);
  for (const [i, art] of [inPerson, virtual].entries()) {
    const x = 4.01 + i * 1.035,
      z = 0.56 + i * 0.36,
      a = -0.26 - i * 0.19;
    const w = 0.908,
      h = (w * 190) / 90;
    box(x, 0.17 + h / 2, z, w, h, 0.044, frame, a);
    const poster = plane(
      x + Math.sin(a) * 0.026,
      0.17 + h / 2,
      z + Math.cos(a) * 0.026,
      w,
      h,
      art,
      a,
    );
    poster.userData.prompt = i ? 'Cursos virtuales' : 'Cursos presenciales';
    scene.add(poster);
    posters.push(poster);
    box(x, 0.17 + h, z, w + 0.034, 0.031, 0.067, '#b4b4b4', a);
    box(x, 0.094, z, w + 0.06, 0.152, 0.149, '#a0a3a9', a);
    box(x, 0.019, z, 0.55, 0.039, 0.4, '#81858b', a);
    footprint(x, z, 1.63, 0.93);
    barrier(x, z, 1, 0.59);
  }
  finish();

  // All openings are in the right wall of the same narrow corridor.
  const doors: { x: number; z: number; width: number }[] = [];
  function doorway(index: number, back: number, size: number) {
    const edge = 0.315,
      aperture = 1.11;
    const z = back - edge - aperture / 2;
    doors[index] = { x: hall - 0.095, z, width: aperture - 0.06 };
    wall(hall, back - edge / 2, 0.14, edge);
    const rest = size - edge - aperture;
    wall(hall, back - size + rest / 2, 0.14, rest);
    box(hall, 2.62, z, 0.14, 0.76, aperture + 0.004, '#f6f5f1');
    for (const sign of [-1, 1])
      box(hall, 1.12, z + (sign * aperture) / 2, 0.175, 2.24, 0.045, doorPaint);
    box(hall, 2.24, z, 0.175, 0.058, aperture + 0.045, doorPaint);
    const name = places[index].name.toUpperCase();
    if (index !== 0)
      plane(hall - 0.074, 2.51, z, 1.02, 0.245, label(name, frame, white, 4.16), -PI / 2);
    const reception = index === 0;
    const badge = reception ? 'SECRETARÍA' : index === 5 ? 'BAÑO' : String(index);
    const width = reception ? 0.615 : 0.36;
    const x = hall - 0.06 - width / 2;
    box(x, 2.12, z - 0.644, width, reception ? 0.2 : 0.29, 0.035, doorPaint);
    for (const sign of [-1, 1]) {
      plane(
        x,
        2.12,
        z - 0.644 + sign * 0.019,
        width - 0.006,
        reception ? 0.194 : 0.284,
        label(badge, frame, white, reception ? 3.2 : 1.24),
        sign === 1 ? 0 : PI,
      );
    }
    if (places[index].title) {
      plane(
        hall - 0.076,
        1.56,
        z - 1.47,
        1.25,
        0.232,
        label(places[index].title, frame, white, 5.4),
        -PI / 2,
      );
    }
    lamp(0, back - size * 0.49);
  }
  doorway(0, receptionDepth, receptionDepth);
  for (let i = 0; i < rooms.length; i++) {
    const back = -i * depth;
    doorway(i + 1, back, depth);
    wall(outside, back - depth / 2, 0.14, depth);
    wall(center, back - depth, depth, 0.14);
  }
  doorway(5, bathroomBack, bathroomBack - corridorEnd);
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

  const interiors: T.Group[] = [];
  for (const [i, { kind }] of rooms.entries()) {
    const back = -i * depth,
      cx = center,
      front = back - depth + 0.145;
    lamp(cx - 1.03, back - depth / 2);
    lamp(cx + 1.03, back - depth / 2);
    if (kind === 'salon' || kind === 'workshop') {
      const interior = kind === 'salon' ? createSalon() : createWorkshop();
      put(interior.group, cx, back);
      for (const { x, z, w, d } of interior.obstacles) barrier(cx + x, back + z, w, d);
      interiors.push(room);
      finish();
      continue;
    }
    const computer = kind === 'computer';
    for (const off of [-1.34, 1.34]) {
      for (const z of [-2.12, -3.435]) {
        const x = cx + off;
        put(computer ? furniture.studentDesk() : furniture.studyTable(), x, back + z);
        for (const u of [-0.414, 0.414]) put(furniture.blackChair(), x + u, back + z + 0.51, PI);
        barrier(x, back + z + 0.24, 1.67, 1.115);
        footprint(x, back + z + 0.19, 2.72, 1.73);
      }
    }
    put(computer ? furniture.teacherDesk() : furniture.teachingTable(), cx - 1.34, back - 4.25, PI);
    put(furniture.blackChair(), cx - 1.34, back - 4.66);
    barrier(cx - 1.34, back - 4.44, 1.48, 0.97);
    box(cx - 1.33, 1.72, front, 1.28, 0.76, 0.124, '#14171f');
    plane(cx - 1.33, 1.72, front + 0.064, 1.227, 0.69, tv);
    put(furniture.wallFan(), cx - 1.33, front, 0, 2.545);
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
        (computer
          ? ['01   Archivos y carpetas', '02   Documentos', '03   Planillas de cálculo']
          : ['01   Presentación', '02   Práctica en equipo', '03   Consultas']
        ).forEach((t, j) => c.fillText(t, 98, 252 + j * 93));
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
    box(cx + 0.715, 1.69, front, 2.5, 1.156, 0.075, silver);
    plane(cx + 0.715, 1.69, front + 0.039, 2.45, 1.11, board);
    box(cx + 0.715, 1.115, front + 0.063, 2.46, 0.026, 0.1, silver);
    box(cx + 1.6, 1.153, front + 0.076, 0.169, 0.055, 0.058, frame);
    box(cx + 0.42, 1.144, front + 0.07, 0.146, 0.024, 0.025, '#344bab');
    plane(cx, 1.78, back - 0.086, 1.44, 0.47, logo, PI);
    interiors.push(room);
    finish();
  }

  // Right-hand door at the end of the corridor. Fixtures are local to the stall.
  const bathX = hall + 1.25;
  wall(bathX, corridorEnd, 2.5, 0.14);
  wall(hall + 2.5, (corridorEnd + bathroomBack) / 2, 0.14, bathroomBack - corridorEnd);
  lamp(bathX, bathroomBack - 1.21);
  finish();
  const ceramic = screen(
    paint(640, 640, (c) => {
      c.fillStyle = '#dfded8';
      c.fillRect(0, 0, 640, 640);
      c.fillStyle = '#f8f6f3';
      for (let n = 0; n < 8; n++)
        for (let j = 0; j < 8; j++) c.fillRect(j * 80 + 1, n * 80 + 1, 78, 78);
    }),
  );
  plane(0, 1.28, bathroomBack - 2.33, 2.38, 2.56, ceramic);
  box(-0.55, 0.46, bathroomBack - 2, 0.91, 0.9, 0.52, '#baa085');
  box(-0.55, 0.91, bathroomBack - 2, 0.99, 0.089, 0.59, white);
  box(-0.55, 0.964, bathroomBack - 2, 0.64, 0.025, 0.36, '#adb5bb');
  box(-0.55, 1.06, bathroomBack - 2.234, 0.05, 0.24, 0.051, silver);
  box(-0.55, 1.18, bathroomBack - 2.14, 0.05, 0.045, 0.22, silver);
  box(-0.55, 1.75, bathroomBack - 2.296, 0.79, 0.94, 0.045, frame);
  plane(-0.55, 1.75, bathroomBack - 2.266, 0.724, 0.873, glass);
  barrier(bathX - 0.55, bathroomBack - 1.99, 0.99, 0.63);
  box(0.59, 0.605, bathroomBack - 2.166, 0.48, 0.398, 0.228, white);
  box(0.59, 0.827, bathroomBack - 2.166, 0.49, 0.038, 0.24, white);
  box(0.59, 0.846, bathroomBack - 2.166, 0.087, 0.019, 0.05, silver);
  const base = new T.Mesh(new T.CylinderGeometry(0.226, 0.15, 0.412, 24), material(white));
  base.scale.z = 1.25;
  put(base, 0.59, bathroomBack - 1.861, 0, 0.206);
  const lid = new T.Mesh(new T.CylinderGeometry(0.237, 0.237, 0.057, 24), material('#e3e3e3'));
  lid.scale.z = 1.29;
  put(lid, 0.59, bathroomBack - 1.86, 0, 0.442);
  footprint(0.59, bathroomBack - 1.941, 1, 1.18);
  barrier(bathX + 0.59, bathroomBack - 1.96, 0.49, 0.87);
  box(1.1, 1.41, bathroomBack - 1.2, 0.082, 0.031, 0.48, silver);
  box(1.06, 1.16, bathroomBack - 1.2, 0.043, 0.5, 0.4, '#85adbe');
  for (const obj of room.children) obj.position.x += bathX;
  finish();
  return { obstacles, posters, interiors, doors };
}
