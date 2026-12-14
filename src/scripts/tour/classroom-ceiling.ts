import * as T from 'three';

type Style = 'white' | 'wood' | 'sand' | 'annex';
const span = 4.86;
const quarterTurn = Math.PI / 2;
const panelsX = 4;
const panelsZ = 3;
const lights: Record<Style, [number, number][]> = {
  white: [
    [-0.65, -3.32],
    [0.65, -3.32],
  ],
  sand: [[0.06, -3.25]],
  annex: [[-1.06, -4.25]],
  wood: [],
};

function texture(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = size;
  draw(sheet.getContext('2d')!);
  const map = new T.CanvasTexture(sheet);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// The grain runs the length of the room. A knot bends the fibres of its own board.
function pine(ctx: CanvasRenderingContext2D, random: () => number) {
  const size = ctx.canvas.width;
  const width = size / 32;
  for (let x = 0; x < size; x += width) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.fillStyle = `hsl(${29 + random() * 6} 43% ${51 + random() * 14}%)`;
    ctx.fillRect(0, 0, width, size);
    const knotX = width * (0.25 + 0.5 * random());
    const knotY = size * random();
    const radius = random() < 0.77 ? 1.8 + random() * 3.2 : 0;
    for (let i = 1; i < width - 1; i++) {
      ctx.beginPath();
      ctx.lineWidth = 0.4 + random() * 1.7;
      ctx.strokeStyle = random() < 0.45 ? '#fff0b025' : '#4925092c';
      for (let y = 0; y <= size; y += 8) {
        const distance = ((y - knotY) / 24) ** 2 + ((i - knotX) / 6) ** 2;
        const bend = (Math.sign(i - knotX) * radius * 1.6) / (1 + distance);
        ctx.lineTo(i + bend + Math.sin(y / 64 + x + i * 0.13) + random() * 0.65, y);
      }
      ctx.stroke();
    }
    if (radius) {
      ctx.beginPath();
      ctx.ellipse(knotX, knotY, radius, radius * 1.6, 0, 0, 2 * Math.PI);
      ctx.fillStyle = '#49200da8';
      ctx.fill();
    }
    ctx.fillStyle = '#422814db';
    ctx.fillRect(0, 0, 1.6, size);
    ctx.fillStyle = '#ffedbc99';
    ctx.fillRect(1.6, 0, 1, size);
    ctx.restore();
  }
}

// Bake the edge shading and reflected light into the ceiling. This keeps the
// light count constant even when all four classrooms are visible from the hall.
function surface(style: Style) {
  let seed = 119;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return texture(style === 'wood' ? 1024 : 512, (ctx) => {
    const size = ctx.canvas.width;
    if (style === 'wood') pine(ctx, random);
    else {
      const w = size / panelsX;
      const h = size / panelsZ;
      for (let i = 0; i < panelsX; i++) {
        for (let j = 0; j < panelsZ; j++) {
          ctx.fillStyle =
            style === 'sand'
              ? `hsl(40 28% ${65 + 4 * random()}%)`
              : `hsl(45 5% ${82 + 5 * random()}%)`;
          ctx.fillRect(i * w, j * h, w + 1, h + 1);
          ctx.strokeStyle = '#382f2622';
          ctx.lineWidth = 3;
          ctx.strokeRect(i * w, j * h, w, h);
        }
      }
    }
    ctx.scale(size / span, size / span);
    for (let i = 0; i < 4; i++) {
      const shadow = ctx.createLinearGradient(0, 0, 0, 0.57);
      shadow.addColorStop(0, '#25190d54');
      shadow.addColorStop(0.24, '#25190d1d');
      shadow.addColorStop(1, '#25190d00');
      ctx.fillStyle = shadow;
      ctx.fillRect(0, 0, span, 0.57);
      ctx.translate(span, 0);
      ctx.rotate(quarterTurn);
    }
    function bounce(x: number, z: number, width: number, depth: number) {
      ctx.save();
      ctx.translate(x + span / 2, -z - 0.07);
      ctx.scale(width, depth);
      const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      light.addColorStop(0, '#fffadede');
      light.addColorStop(0.43, '#fff7db52');
      light.addColorStop(1, '#fff5d600');
      ctx.fillStyle = light;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    for (const [x, z] of lights[style]) bounce(x, z, 0.95, 0.95);
    if (style === 'wood') {
      bounce(0.4, -4.93, 2.15, 1.22);
      bounce(-1.18, -1.9, 0.55, 0.55);
    }
    if (style === 'annex') bounce(2.43, -1.84, 1.05, 1.72);
  });
}

export function createCeiling(style: Style): T.Group {
  const group = new T.Group();
  const paint = new T.MeshBasicMaterial({ map: surface(style) });
  const rail = new T.MeshLambertMaterial({ color: '#403b37' });
  const fixture = new T.MeshLambertMaterial({ color: '#e7e6e1' });
  const lit = new T.MeshBasicMaterial({ color: '#fffefa' });
  const halo = new T.MeshBasicMaterial({
    map: texture(96, (c) => {
      const glow = c.createRadialGradient(48, 48, 0, 48, 48, 48);
      glow.addColorStop(0, '#fffde9ee');
      glow.addColorStop(0.26, '#fffde954');
      glow.addColorStop(0.61, '#fffde912');
      glow.addColorStop(1, '#fffde900');
      c.fillStyle = glow;
      c.fillRect(0, 0, 96, 96);
    }),
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  });
  halo.forceSinglePass = true;
  const plane = new T.PlaneGeometry();
  const box = new T.BoxGeometry();
  const rod = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  function add(
    shape: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d = 1,
    parent = group,
  ) {
    const obj = new T.Mesh(shape, mat);
    obj.scale.set(w, h, d);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  add(plane, paint, 0, 2.984, -2.5, span, span).rotation.x = quarterTurn;
  if (style !== 'wood') {
    for (let i = 1; i < panelsX; i++)
      add(box, rail, span * (i / panelsX - 0.5), 2.978, -2.5, 0.021, 0.014, span);
    for (let i = 1; i < panelsZ; i++)
      add(box, rail, 0, 2.975, -0.07 - (span * i) / panelsZ, span, 0.014, 0.018);
  }
  for (const [x, z] of lights[style]) {
    add(rod, rail, x, 2.976, z, 0.055, 0.024, 0.055);
    add(rod, rail, x, 2.909, z, 0.007, 0.125, 0.007);
    add(rod, rail, x, 2.835, z, 0.037, 0.051, 0.037);
    add(rod, fixture, x, 2.798, z, 0.05, 0.033, 0.05);
    add(rod, lit, x, 2.751, z, 0.088, 0.072, 0.088);
    add(plane, halo, x, 2.751, z, 0.46, 0.46);
    add(plane, halo, x, 2.751, z, 0.46, 0.46).rotation.y = quarterTurn;
    add(plane, halo, x, 2.751, z, 0.46, 0.46).rotation.x = quarterTurn;
  }
  if (style === 'wood') {
    add(rod, fixture, -1.18, 2.965, -1.9, 0.136, 0.04, 0.136);
    add(rod, lit, -1.18, 2.941, -1.9, 0.114, 0.013, 0.114);
  }
  if (style === 'wood' || style === 'annex') {
    // Two fluorescent strips on the teaching wall or one over the salon mirror.
    const strip = new T.Group();
    group.add(strip);
    const side = style === 'annex';
    if (side) {
      strip.position.set(2.43, 2.68, -1.84);
      strip.rotation.y = -quarterTurn;
    } else strip.position.set(0.4, 2.68, -4.93);
    for (const x of side ? [0] : [-0.635, 0.635]) {
      add(box, fixture, x, 0, 0.022, 1.23, 0.087, 0.044, strip);
      for (const end of [-0.59, 0.59])
        add(box, fixture, x + end, 0, 0.061, 0.038, 0.071, 0.053, strip);
      add(rod, lit, x, 0, 0.068, 0.043, 1.15, 0.043, strip).rotation.z = quarterTurn;
      add(plane, halo, x, 0, 0.095, 1.92, 0.58, 1, strip);
    }
  }
  return group;
}
