import * as T from 'three';
import { corridorEnd, hall } from './places';

const side = hall - 0.07;
const length = -corridorEnd;
const quarterTurn = Math.PI / 2;
type Brush = CanvasRenderingContext2D;
type Random = () => number;

function texture(width: number, height: number, draw: (c: Brush, random: Random) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  let seed = 251;
  draw(
    canvas.getContext('2d', { willReadFrequently: true })!,
    () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

// Weathering at several scales. Opposite edges share samples for seamless repeats.
function mottling(c: Brush, random: Random, strength: number, relief = false) {
  const { width, height } = c.canvas;
  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = height;
  const ctx = layer.getContext('2d', { willReadFrequently: true })!;
  const sample = document.createElement('canvas');
  const source = sample.getContext('2d', { willReadFrequently: true })!;
  for (const scale of [64, 32, 16, 8, 4, 2]) {
    const w = width / scale;
    const h = height / scale;
    sample.width = w + 2;
    sample.height = h + 2;
    const data = source.createImageData(w + 2, h + 2);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = ((y + 1) * (w + 2) + x + 1) * 4;
        data.data[i] = random() * 255;
        data.data[i + 3] = 255;
      }
    }
    source.putImageData(data, 0, 0);
    source.drawImage(sample, 1, h, w, 1, 1, 0, w, 1);
    source.drawImage(sample, 1, 1, w, 1, 1, h + 1, w, 1);
    source.drawImage(sample, w, 0, 1, h + 2, 0, 0, 1, h + 2);
    source.drawImage(sample, 1, 0, 1, h + 2, w + 1, 0, 1, h + 2);
    ctx.globalAlpha = scale === 64 ? 1 : 0.23;
    ctx.drawImage(sample, -scale, -scale, width + scale * 2, height + scale * 2);
  }
  const field = ctx.getImageData(0, 0, width, height).data;
  const pixels = c.getImageData(0, 0, width, height);
  for (let i = 0; i < field.length; i += 4) {
    const grain = field[i];
    const ridge = relief ? grain - field[(i + width * 4 + 16) % field.length] : 0;
    const delta = (grain - 128 + ridge * 0.7 + (random() - 0.5) * 49) * strength;
    pixels.data[i] += delta;
    pixels.data[i + 1] += delta;
    pixels.data[i + 2] += delta;
  }
  c.putImageData(pixels, 0, 0);
}

function limewash(c: Brush, random: Random) {
  const { width, height } = c.canvas;
  const plaster = c.createLinearGradient(0, 0, 0, height);
  plaster.addColorStop(0, '#d6d5ce');
  plaster.addColorStop(0.12, '#f4f2ea');
  plaster.addColorStop(0.69, '#eeeae2');
  plaster.addColorStop(0.93, '#dcdad0');
  plaster.addColorStop(1, '#9f9b89');
  c.fillStyle = plaster;
  c.fillRect(0, 0, width, height);
  for (let i = 0; i < 380; i++) {
    const x = random() * width,
      y = height * (1 - 0.22 * random() ** 3);
    const r = random() * 50;
    const patina = c.createRadialGradient(x, y, 0, x, y, r);
    patina.addColorStop(0, '#6451302d');
    patina.addColorStop(1, '#64513000');
    c.fillStyle = patina;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  mottling(c, random, 0.46, true);
}

function mosaic(c: Brush, random: Random) {
  // 20 cm cement tiles, with two bands of the original patterned border.
  const unit = 64;
  const { width, height } = c.canvas;
  c.fillStyle = '#74665a';
  c.fillRect(0, 0, width, height);
  for (let row = 0; row < height / unit; row++) {
    for (let col = 0; col < 6; col++) {
      const x = col * unit,
        y = row * unit;
      const isRed = (row + col) % 2 === 0;
      const color =
        col === 0 || col === 5 ? '#b7ae96' : col === 4 ? '#cabd99' : isRed ? '#ac6c65' : '#ccab6f';
      c.save();
      c.translate(x, y);
      c.fillStyle = color;
      c.fillRect(0, 0, unit - 1, unit - 1);
      if (col === 4 || col === 0) {
        if (col === 0) {
          c.translate(unit, 0);
          c.scale(-1, 1);
        }
        c.fillStyle = '#494a46';
        c.fillRect(2, 0, 8, unit - 1);
        c.fillRect(15, 0, 3, unit - 1);
        c.fillStyle = '#d69741';
        c.fillRect(10, 0, 5, unit - 1);
        c.strokeStyle = '#59574c';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(39, 0);
        c.bezierCurveTo(75, 18, 3, 46, 39, 64);
        c.stroke();
        for (const direction of [-1, 1]) {
          c.beginPath();
          c.ellipse(39 + 8 * direction, 32 + 12 * direction, 4, 11, 0.77, 0, Math.PI * 2);
          c.fillStyle = '#54564c';
          c.fill();
        }
      }
      c.fillStyle = random() < 0.5 ? '#fff3dd' : '#241211';
      c.globalAlpha = random() * 0.14;
      c.fillRect(0, 0, unit - 1, unit - 1);
      c.globalAlpha = 1;
      c.strokeStyle = '#fff6e92b';
      c.strokeRect(1, 1, unit - 3, unit - 3);
      for (let i = 0; i < 14; i++) {
        c.fillStyle = random() < 0.5 ? '#483c3247' : '#f4ede96b';
        c.fillRect(random() * unit, random() * unit, random() * 2 + 0.25, 0.9);
      }
      c.restore();
    }
  }
  const edges = c.createLinearGradient(0, 0, width, 0);
  edges.addColorStop(0, '#18140fcc');
  edges.addColorStop(0.055, '#342a222b');
  edges.addColorStop(0.28, '#342a2200');
  edges.addColorStop(0.78, '#342a2200');
  edges.addColorStop(0.955, '#342a222b');
  edges.addColorStop(1, '#18140fcc');
  c.fillStyle = edges;
  c.fillRect(0, 0, width, height);
  mottling(c, random, 0.36);
}

function timber(c: Brush, random: Random) {
  for (let y = 0; y < 1024; y += 32) {
    c.fillStyle = `hsl(${26 + random() * 7} 33% ${36 + random() * 11}%)`;
    c.fillRect(0, y, 512, 32);
    for (let i = 0; i < 34; i++) {
      c.fillStyle = random() < 0.5 ? '#ffd99720' : '#29150e31';
      c.fillRect(random() * 512 - 150, y + random() * 31, random() * 400, 0.82);
    }
    c.fillStyle = '#dec397';
    c.fillRect(0, y + 1, 512, 1);
    c.fillStyle = '#36251e';
    c.fillRect(0, y, 512, 1.5);
  }
}

const lamps = [1.84, 9.55, 14.55, 18.64];

// Bake pools of daylight, lamp bounce and contact shade into vertices.
// The long passage needs no extra per-pixel light or shadow passes on mobile.
export function illuminate(geometry: T.BufferGeometry, roof = false) {
  const vertices = geometry.getAttribute('position');
  const colors = new Float32Array(vertices.count * 3);
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i);
    const y = vertices.getY(i);
    const depth = -vertices.getZ(i);
    const pool = (at: number, width: number) => Math.exp(-(((depth - at) / width) ** 2));
    const daylight = pool(5.86, 2.1) + pool(21.84, 1.68);
    const beam = pool(5.68 - y * 0.45 + x * 0.55, 1.09);
    const fade = 1 - 0.38 * pool(length, 0.42);
    let strip = 0;
    for (const at of lamps) strip += pool(at, roof ? 0.83 : 1.68);
    const bounce = roof ? 2.4 * Math.exp(-((x * x) / 0.075)) : 0.22 + y * 0.086;
    const warm = pool(0, 1.38) * 0.46 + pool(21.68, 1.1) * 0.26;
    const light = (roof ? 0.26 : 0.145) + strip * bounce;
    const edge = fade * (roof ? 1 - 1.35 * x * x : 1);
    colors[i * 3] = (light * 0.78 + daylight * 0.41 + warm + beam * 0.21) * edge;
    colors[i * 3 + 1] = (light + daylight * 0.45 + warm * 0.76 + beam * 0.196) * edge;
    colors[i * 3 + 2] = (light * 0.95 + daylight * 0.5 + warm * 0.6 + beam * 0.175) * edge;
  }
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  return geometry;
}

export function createPassage(): T.Group {
  const group = new T.Group();
  const cube = new T.BoxGeometry();
  const plane = new T.PlaneGeometry();
  const paint = new Map<string, T.MeshLambertMaterial>();
  const material = (finish: string | T.Material) => {
    if (typeof finish !== 'string') return finish;
    if (!paint.has(finish)) paint.set(finish, new T.MeshLambertMaterial({ color: finish }));
    return paint.get(finish)!;
  };
  function add(shape: T.BufferGeometry, finish: string | T.Material, x = 0, y = 0, z = 0) {
    const part = new T.Mesh(shape, material(finish));
    part.position.set(x, y, z);
    group.add(part);
    return part;
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    finish: string | T.Material,
  ) {
    add(cube, finish, x, y, z).scale.set(w, h, d);
  }

  const tiles = texture(384, 1536, mosaic);
  tiles.repeat.y = length / 4.88;
  const pavement = new T.PlaneGeometry(side + hall, length, 4, 104)
    .rotateX(-quarterTurn)
    .translate((hall - side) / 2, 0, -length / 2);
  add(illuminate(pavement), new T.MeshBasicMaterial({ map: tiles, vertexColors: true }));
  const charcoal = '#292d31';
  const iron = '#505450';
  for (const z of [-6.88, -20.16]) {
    box(0.095, 0.002, z, 0.186, 0.004, 0.186, '#866951');
    box(0.095, 0.004, z, 0.163, 0.003, 0.163, charcoal);
    for (let i = 0; i < 9; i++) box(0.025 + i * 0.0175, 0.006, z, 0.009, 0.004, 0.153, iron);
  }

  const lime = texture(1024, 512, limewash);
  lime.repeat.x = length / 6;
  const wall = new T.PlaneGeometry(length, 3, 104, 10)
    .rotateY(quarterTurn)
    .translate(-side, 1.5, -length / 2);
  add(illuminate(wall), new T.MeshBasicMaterial({ map: lime, vertexColors: true }));

  const sky = new T.MeshBasicMaterial({ color: '#f4fbff' });
  const flash = new T.MeshBasicMaterial({ color: '#ffffff' });
  const warmWhite = '#d7d3c7';
  const patina = new T.MeshBasicMaterial({ map: lime.clone(), color: '#c3c7c5' });
  patina.map!.repeat.set(0.91, 0.65);
  patina.map!.offset.y = 0.29;
  for (const [a, b] of [
    [3.8, 8],
    [20.1, length],
  ]) {
    const mid = -(a + b) / 2;
    for (const sign of [-1, 1]) box(sign * (side + 0.05), 4, mid, 0.1, 2, b - a, patina);
    for (const z of [-a, -b]) box(0, 4, z, 2 * side, 2, 0.08, patina);
    box(0, 5, mid, side * 2, 0.01, b - a, sky);
  }
  const boards = texture(512, 1024, timber);
  for (const [a, b] of [
    [0, 3.8],
    [8, 20.1],
  ]) {
    const span = b - a;
    const map = boards.clone();
    map.repeat.y = span / 3.42;
    const roof = new T.PlaneGeometry(2 * side, span, 8, Math.ceil(span * 8))
      .rotateX(quarterTurn)
      .translate(0, 2.97, -(a + b) / 2);
    add(illuminate(roof, true), new T.MeshBasicMaterial({ map, vertexColors: true }));
    for (const z of [-a - 0.04, -b + 0.04]) {
      box(0, 2.93, z, side * 2, 0.14, 0.08, '#63452e');
      box(0, 2.859, z, side * 2, 0.01, 0.078, '#42291f');
    }
    box(side - 0.025, 2.919, -(a + b) / 2, 0.05, 0.085, span, '#63452e');
  }
  const glowMap = texture(128, 128, (c) => {
    const halo = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    halo.addColorStop(0, '#ffffffb8');
    halo.addColorStop(0.35, '#fffff749');
    halo.addColorStop(1, '#fffff700');
    c.fillStyle = halo;
    c.fillRect(0, 0, 128, 128);
  });
  const glow = new T.MeshBasicMaterial({ map: glowMap, transparent: true, depthWrite: false });
  for (const distance of lamps) {
    const halo = add(plane, glow, 0, 2.928, -distance);
    halo.scale.set(0.58, 1.95, 1);
    halo.rotation.x = quarterTurn;
    box(0, 2.946, -distance, 0.083, 0.05, 1.21, '#c3c8c5');
    const strip = add(new T.CylinderGeometry(0.017, 0.017, 1.16, 10), flash, 0, 2.903, -distance);
    strip.rotation.x = quarterTurn;
    for (const dir of [-1, 1]) box(0, 2.908, -distance + dir * 0.59, 0.042, 0.059, 0.021, iron);
  }

  // A high grille at the end of the passage lets the light in above the wall.
  const end = new T.MeshBasicMaterial({ map: lime.clone(), color: '#e9d6cc' });
  end.map!.repeat.set(0.2, 0.72);
  box(0, 1.065, corridorEnd, side * 2, 2.13, 0.075, end);
  box(0, 2.565, corridorEnd - 0.021, side * 2, 0.87, 0.028, sky);
  for (let i = -5; i <= 5; i++)
    box(i * 0.111, 2.565, corridorEnd + 0.018, 0.012, 0.87, 0.015, iron);
  for (const y of [2.13, 2.55, 2.995])
    box(0, y, corridorEnd + 0.018, side * 2, 0.024, 0.026, charcoal);

  const grille = new T.MeshBasicMaterial({
    map: texture(384, 384, (c) => {
      c.fillStyle = '#cccac0';
      c.fillRect(0, 0, 384, 384);
      c.translate(192, 192);
      const disk = (r: number, color: string) => {
        c.beginPath();
        c.arc(0, 0, r, 0, 2 * Math.PI);
        c.fillStyle = color;
        c.fill();
      };
      disk(188, '#716e67');
      disk(182, '#343736');
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(25, -64, 160, -90, 176, -31);
        c.bezierCurveTo(170, 22, 79, 54, 10, 20);
        c.fillStyle = '#72736d';
        c.fill();
        c.rotate(quarterTurn);
      }
      c.strokeStyle = '#c8c8bc';
      c.lineWidth = 2.4;
      for (let r = 43; r < 186; r += 9) {
        c.beginPath();
        c.arc(0, 0, r, 0, Math.PI * 2);
        c.stroke();
      }
      for (let i = 0; i < 12; i++) {
        c.rotate(Math.PI / 6);
        c.fillStyle = '#dcdbcf';
        c.fillRect(-1, 34, 2, 149);
      }
      disk(40, '#d9dacf');
      disk(33, '#b5b5aa');
    }),
  });
  const conduit = (points: number[][], size: number, color: string) => {
    const route = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)));
    add(new T.TubeGeometry(route, 18, size, 6, false), color);
  };
  const shade = new T.MeshBasicMaterial({
    map: glowMap,
    color: '#0b120f',
    transparent: true,
    depthWrite: false,
  });
  // Condensers project from the right-hand wall, leaving the aisle clear.
  for (const z of [-5.02, -13.55, -19.35]) {
    const y = z > -8 ? 2.93 : 2.62;
    const shadow = add(plane, shade, side - 0.003, y - 0.08, z);
    shadow.rotation.y = -quarterTurn;
    shadow.scale.set(1.71, 1.32, 1);
    for (const dz of [-0.293, 0.293]) {
      box(0.584, y + 0.022, z + dz, 0.034, 0.76, 0.043, iron);
      box(0.39, y - 0.302, z + dz, 0.446, 0.036, 0.042, iron);
      box(0.394, y - 0.268, z + dz, 0.276, 0.043, 0.038, charcoal);
    }
    box(0.378, y, z, 0.31, 0.498, 0.78, warmWhite);
    box(0.38, y + 0.244, z, 0.328, 0.023, 0.801, '#e5e3d7');
    box(0.21, y, z + 0.242, 0.028, 0.483, 0.015, '#b6b9b7');
    const fan = add(plane, grille, 0.222, y, z - 0.092);
    fan.scale.set(0.465, 0.465, 1);
    fan.rotation.y = -quarterTurn;
    box(0.218, y + 0.132, z + 0.305, 0.014, 0.068, 0.101, '#305e78');
    box(0.216, y + 0.073, z + 0.305, 0.016, 0.025, 0.101, '#ad5b46');
    for (let i = 0; i < 14; i++)
      box(0.371, y + 0.162 - i * 0.016, z - 0.39, 0.201, 0.007, 0.004, iron);
    box(0.347, y + 0.042, z + 0.391, 0.137, 0.191, 0.008, '#b8bfb8');
    for (let i = 0; i < 8; i++)
      box(0.346, y + 0.077 - i * 0.014, z + 0.396, 0.091, 0.003, 0.003, '#686e68');
    for (const dx of [0, 0.064]) {
      const x = 0.355 + dx;
      box(x, y - 0.14, z + 0.403, 0.049, 0.056, 0.038, '#99713d');
      conduit(
        [
          [x, y - 0.14, z + 0.423],
          [x, y - 0.16, z + 0.49],
          [0.526, y + 0.043, z + 0.59 + dx],
          [side, y + 0.053, z + 0.59 + dx],
        ],
        0.018,
        warmWhite,
      );
    }
    conduit(
      [
        [0.429, y + 0.12, z + 0.39],
        [0.431, y - 0.043, z + 0.527],
        [0.512, y - 0.231, z + 0.618],
        [side, y - 0.145, z + 0.784],
      ],
      0.007,
      charcoal,
    );
  }
  return group;
}
