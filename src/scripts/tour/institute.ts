import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFurniture } from './furniture';
import { createReception } from './reception';
import { createRestroom } from './restroom';
import { createPassage, illuminate } from './passage';
import { buildFront } from './front';
import { createStreet } from './street';
import { createClassrooms } from './classrooms';
import {
  hall,
  depth,
  center,
  receptionDepth,
  entranceZ,
  rooms,
  roomZ,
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
// Blend several scales of the same seeded grain into plaster and glazed clay.
// Noise is created once on load, never on a camera move.
function patina(c: Brush, random: () => number, amount: number) {
  const field = document.createElement('canvas');
  field.width = field.height = 128;
  const ctx = field.getContext('2d')!;
  const data = ctx.createImageData(128, 128);
  for (let n = 0; n < data.data.length; n += 4) {
    const sample = 255 * random();
    data.data[n] = sample;
    data.data[n + 1] = sample * 0.97;
    data.data[n + 2] = sample * 0.9;
    data.data[n + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  c.save();
  c.globalCompositeOperation = 'soft-light';
  for (const [scale, weight] of [
    [17, 0.17],
    [42, 0.14],
    [88, 0.11],
    [128, 0.09],
  ]) {
    c.globalAlpha = amount * weight;
    c.drawImage(field, 0, 0, scale, scale, 0, 0, c.canvas.width, c.canvas.height);
  }
  c.restore();
}
function shade(width: number, height: number) {
  return paint(width, height, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#b9babb');
    sky.addColorStop(0.12, '#f6f6f5');
    sky.addColorStop(0.48, '#ffffff');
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
    // Under the classroom lights, painted plaster has a slight grain, and
    // the washable lower band is a touch warmer than the rest of the wall.
    c.fillStyle = '#c3b7a82b';
    c.fillRect(0, height * 0.625, width, height * 0.375);
    let seed = 763;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) {
      const x = width * random(),
        y = height * random(),
        r = 4 + random() * 36;
      const patch = c.createRadialGradient(x, y, 0, x, y, r);
      patch.addColorStop(0, '#675e500c');
      patch.addColorStop(1, '#675e5000');
      c.fillStyle = patch;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Worn enamel at chair height, with light texture over the rest of the wall.
    for (let i = 0; i < 260; i++) {
      const x = random() * width,
        y = height * (0.66 + random() * 0.29);
      c.strokeStyle = random() < 0.75 ? '#44342517' : '#ffffff6b';
      c.lineWidth = 0.3 + random() * 1.45;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + random() * 11, y - 3 + random() * 6);
      c.stroke();
    }
    patina(c, random, 0.85);
    const plaster = c.getImageData(0, 0, width, height);
    for (let i = 0; i < plaster.data.length; i += 4) {
      const value = (random() - 0.5) * 17;
      for (let j = 0; j < 3; j++) plaster.data[i + j] += value;
    }
    c.putImageData(plaster, 0, 0);
  });
}
function ceramicFloor() {
  let seed = 41;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const texture = paint(1024, 1024, (c) => {
    const size = 256;
    for (let x = 0; x < 1024; x += size)
      for (let y = 0; y < 1024; y += size) {
        const shift = Math.floor(random() * 14);
        const g = c.createLinearGradient(x, y, x + size, y + size);
        g.addColorStop(0, 'rgb(' + (211 - shift) + ',' + (197 - shift) + ',' + (168 - shift) + ')');
        g.addColorStop(1, 'rgb(' + (228 - shift) + ',' + (213 - shift) + ',' + (180 - shift) + ')');
        c.fillStyle = g;
        c.fillRect(x, y, size, size);
        c.fillStyle = '#675c4b';
        c.fillRect(x, y, 3.3, size);
        c.fillRect(x, y, size, 3.3);
        c.fillStyle = '#fff6e3';
        c.fillRect(x + 3.3, y + 3.3, 1, size - 3.3);
        c.fillRect(x + 3.3, y + 3.3, size - 3.3, 1);
        c.fillStyle = '#37281733';
        c.fillRect(x + size - 1.3, y, 1.3, size);
        c.fillRect(x, y + size - 1.3, size, 1.3);
        c.fillStyle = '#64564133';
        for (let i = 0; i < 2350; i++)
          c.fillRect(x + size * random(), y + size * random(), random() * 2, 0.9);
      }
    patina(c, random, 0.81);
  });
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  return (width: number, length: number) => {
    const map = texture.clone();
    map.repeat.set(width / 1.56, length / 1.56);
    return new T.MeshPhongMaterial({
      map,
      bumpMap: map,
      bumpScale: 0.0013,
      shininess: 53,
      specular: 0x484741,
    });
  };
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
    const surface = new T.Mesh(g, mat);
    surface.castShadow =
      !mat.transparent && mat instanceof T.MeshPhongMaterial && !mat.userData.backdrop;
    surface.receiveShadow = !mat.transparent;
    room.add(surface);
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
  const plaster = shade(1024, 640);
  const wallPaint = new T.MeshPhongMaterial({
    map: plaster,
    bumpMap: plaster,
    bumpScale: 0.00085,
    specular: 0x0e0d0b,
    shininess: 10,
  });
  wallPaint.userData.backdrop = true;
  const hallPaint = new T.MeshBasicMaterial({ map: wallPaint.map, vertexColors: true });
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
    if (x === hall && z < 0) {
      const face = new T.PlaneGeometry(d, height, Math.ceil(8 * d), 10)
        .rotateY(-PI / 2)
        .translate(hall - 0.071, height / 2, z);
      room.add(new T.Mesh(illuminate(face), hallPaint));
    }
    box(x, 0.068, z, w + 0.018, 0.136, d + 0.018, '#b9aa95');
    box(x, height - 0.047, z, w + 0.025, 0.092, d + 0.025, '#d8d8d6');
    barrier(x, z, w, d);
  }
  function finish() {
    batch(room);
    scene.add(room);
    room = new T.Group();
  }
  const outside = hall + depth;
  const midZ = (receptionDepth + corridorEnd) / 2;
  const length = receptionDepth - corridorEnd;
  const tiles = ceramicFloor();
  const floor = plane(center, 0, midZ, depth, length, tiles(depth, length));
  floor.rotation.x = -PI / 2;
  box(center, height + 0.05, midZ, depth, 0.1, length, '#fffefb');
  const hemi = new T.HemisphereLight(0xfffdf9, 0xe2e2ee, 2.12);
  const sun = new T.DirectionalLight(0xfff6e4, 1.48);
  sun.position.set(-3, 6, 4);
  const fill = new T.DirectionalLight(0xe8f4ff, 0.55);
  fill.position.set(5, 1, -2);
  scene.add(hemi, sun, fill);
  wall(outside, receptionDepth / 2, 0.14, receptionDepth);
  wall(center, 0, depth, 0.14);
  barrier(0, corridorEnd, hall * 2, 0.14);
  barrier(-hall, midZ, 0.14, length);
  barrier(center, receptionDepth, depth, 0.14);
  barrier(hall, entranceZ, 0.14, 2 * (entranceZ - receptionDepth) + 0.25);
  barrier(-hall, entranceZ, 0.14, 2 * (entranceZ - receptionDepth) + 0.25);
  finish();

  const passage = createPassage();
  room.add(passage);
  finish();

  scene.background = new T.Color(0xd8eafa);
  room.add(createStreet());
  const street = room;
  finish();
  buildFront({ box, plane, put, paint, barrier, brand, tiles });
  const entry = room;
  finish();
  const reception = createReception(furniture, brand, inPerson, virtual);
  room.add(reception.group);
  obstacles.push(...reception.obstacles);
  posters.push(...reception.posters);
  scene.add(...posters);
  const office = room;
  finish();

  // All openings are in the right wall of the same narrow corridor.
  const doors: { x: number; z: number; width: number }[] = [];
  function doorway(index: number, back: number, size: number) {
    const classroom = rooms[index - 1];
    const aperture = !classroom
      ? index === 0
        ? 1.27
        : 0.94
      : classroom.kind === 'class' || classroom.kind === 'standard'
        ? 1.42
        : 1.11;
    const trim = '#242327';
    const z = classroom ? back - size / 2 + classroom.door : index === 0 ? 0.94 : back - size / 2;
    const edge = back - z - aperture / 2;
    doors[index] = { x: hall - 0.095, z, width: aperture - 0.06 };
    wall(hall, back - edge / 2, 0.14, edge);
    const rest = size - edge - aperture;
    wall(hall, back - size + rest / 2, 0.14, rest);
    box(hall, 2.62, z, 0.14, 0.76, aperture + 0.004, '#f6f5f1');
    if (index !== 0) {
      const lintel = new T.PlaneGeometry(aperture, 0.76, 8, 3)
        .rotateY(-PI / 2)
        .translate(hall - 0.071, 2.62, z);
      room.add(new T.Mesh(illuminate(lintel), hallPaint));
    }
    for (const sign of [-1, 1])
      box(hall, 1.12, z + (sign * aperture) / 2, 0.175, 2.24, 0.045, trim);
    box(hall, 2.24, z, 0.175, 0.058, aperture + 0.045, trim);
    const name = places[index].name.toUpperCase();
    const badge = classroom ? name + ' · ' + places[index].title : name;
    const width = classroom ? 0.84 : index === 0 ? 0.48 : 0.29;
    box(hall - 0.078, 2.4, z, 0.018, 0.144, width, trim);
    plane(
      hall - 0.088,
      2.4,
      z,
      width - 0.013,
      0.13,
      label(badge, frame, white, width / 0.13),
      -PI / 2,
    );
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

  const interiors: T.Group[] = [];
  const buildRoom = createClassrooms(furniture);
  for (const [i, config] of rooms.entries()) {
    const interior = buildRoom(config);
    // The photographs face into each room from the hall. Rotate the complete
    // model and its collision boxes together so each whiteboard faces the door.
    put(interior.group, hall, roomZ(i), -PI / 2);
    for (const { x, z, w, d } of interior.obstacles) barrier(hall - z, roomZ(i) + x, d, w);
    interiors.push(room);
    finish();
  }

  // Right-hand door at the end of the corridor. Fixtures are local to the stall.
  const bathX = hall + 1.25;
  wall(bathX, corridorEnd, 2.5, 0.14);
  wall(hall + 2.5, (corridorEnd + bathroomBack) / 2, 0.14, bathroomBack - corridorEnd);
  finish();
  const bathroom = createRestroom();
  const middle = (bathroomBack + corridorEnd) / 2;
  put(bathroom.group, hall, middle, -PI / 2);
  for (const { x, z, w, d } of bathroom.obstacles) barrier(hall - z, middle + x, d, w);
  const restroom = room;
  finish();
  return {
    obstacles,
    posters,
    interiors,
    doors,
    hemi,
    sun,
    fill,
    entry,
    office,
    restroom,
    street,
  };
}
