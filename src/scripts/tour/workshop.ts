import {
  BoxGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import type { Barrier } from './navigation';

type Point = [number, number, number];
const ink = '#1e2d40',
  black = '#131c29',
  blue = '#114998',
  light = '#f1f2eb',
  steel = '#9aaabe',
  red = '#e84234',
  yellow = '#ffb628',
  teal = '#11948b',
  mat = '#087ec4',
  wood = '#cf9864',
  pi = Math.PI;

function painting(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d')!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new MeshBasicMaterial({ map });
}

export function createWorkshop(): { group: Group; obstacles: Barrier[] } {
  const group = new Group();
  const obstacles: Barrier[] = [];
  const materials = new Map<string, Material>();
  const cube = new BoxGeometry(),
    quad = new PlaneGeometry(),
    drum = new CylinderGeometry(1, 1, 1, 16),
    globe = new SphereGeometry(1, 16, 10);
  function mesh(
    parent: Group,
    shape: BufferGeometry,
    color: string | Material,
    x: number,
    y: number,
    z: number,
  ) {
    let m: Material;
    if (typeof color === 'string') {
      if (!materials.has(color))
        materials.set(
          color,
          new MeshPhongMaterial({ color, shininess: color === steel ? 75 : 14 }),
        );
      m = materials.get(color)!;
    } else m = color;
    const part = new Mesh(shape, m);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  }
  function frame(parent: Group, x: number, y: number, z: number, angle = 0) {
    const g = new Group();
    g.position.set(x, y, z);
    g.rotation.y = angle;
    parent.add(g);
    return g;
  }
  function box(
    g: Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
  ) {
    const obj = mesh(g, cube, c, x, y, z);
    obj.scale.set(w, h, d);
    return obj;
  }
  function face(g: Group, x: number, y: number, z: number, w: number, h: number, c: Material) {
    const obj = mesh(g, quad, c, x, y, z);
    obj.scale.set(w, h, 1);
    return obj;
  }
  function cylinder(
    g: Group,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    c: string,
    front = false,
  ) {
    const obj = mesh(g, drum, c, x, y, z);
    obj.scale.set(r, h, r);
    if (front) obj.rotation.x = pi / 2;
    return obj;
  }
  function ring(g: Group, x: number, y: number, z: number, r: number, t: number, c: string) {
    return mesh(g, new TorusGeometry(r, t, 6, 32), c, x, y, z);
  }
  function lead(g: Group, points: Point[], r: number, c: string) {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    mesh(g, new TubeGeometry(curve, 14, r, 6, false), c, 0, 0, 0);
  }
  const contact = painting(128, 128, (c) => {
    const shade = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    shade.addColorStop(0, '#19142185');
    shade.addColorStop(0.54, '#19142155');
    shade.addColorStop(1, '#19142100');
    c.fillStyle = shade;
    c.fillRect(0, 0, 128, 128);
  });
  contact.transparent = true;
  contact.depthWrite = false;
  function shadow(g: Group, x: number, y: number, z: number, w: number, d: number) {
    face(g, x, y + 0.002, z, w, d, contact).rotation.x = -pi / 2;
  }
  function sign(g: Group, title: string, w: number) {
    const text = painting(1024, 120, (c) => {
      c.fillStyle = '#0c2c75';
      c.fillRect(0, 0, 1024, 120);
      c.fillStyle = '#ec3345';
      c.fillRect(0, 0, 18, 120);
      c.fillStyle = 'white';
      c.font = 'bold 72px Arial';
      c.textAlign = 'center';
      c.fillText(title, 520, 86, 952);
    });
    box(g, 0, 2.38, -0.362, w, 0.235, 0.044, ink);
    face(g, 0, 2.38, -0.339, w, 0.235, text);
  }
  const pegboard = painting(512, 256, (c) => {
    c.fillStyle = '#485872';
    c.fillRect(0, 0, 512, 256);
    for (let x = 8; x < 512; x += 16)
      for (let y = 8; y < 256; y += 16) {
        c.fillStyle = '#8391a6';
        c.fillRect(x - 2, y, 5, 4);
        c.fillStyle = '#1b283f';
        c.fillRect(x - 2, y - 2, 5, 5);
      }
  });
  // Each workstation faces its local +Z. Walking space stays clear between the
  // stools and the side benches, and across the whole front of the room.
  function bench(x: number, z: number, w: number, rotation: number) {
    const g = frame(group, x, 0, z, rotation);
    obstacles.push({ x, z, w: rotation ? 0.74 : w, d: rotation ? w : 0.74 });
    box(g, 0, 0.87, 0, w, 0.08, 0.74, wood);
    box(g, 0, 0.805, 0, w - 0.05, 0.06, 0.695, ink);
    box(g, 0, 0.856, 0.372, w, 0.008, 0.005, '#956042');
    for (const s of [-1, 1]) {
      const end = (w / 2 - 0.073) * s;
      shadow(g, s * w * 0.235, 0, 0.03, w * 0.55, 0.824);
      for (const t of [-1, 1]) box(g, end, 0.412, t * 0.285, 0.064, 0.824, 0.064, ink);
      box(g, end, 0.185, 0, 0.055, 0.055, 0.627, ink);
    }
    box(g, 0, 0.25, -0.29, w - 0.12, 0.1, 0.05, ink);
    const drawers = (w / 2 - 0.32) * (x < 0 ? -1 : 1);
    box(g, drawers, 0.48, 0, 0.43, 0.647, 0.6, ink);
    for (let i = 0; i < 4; i++) {
      const y = 0.25 + i * 0.151;
      box(g, drawers, y, 0.305, 0.4, 0.138, 0.024, blue);
      box(g, drawers, y + 0.025, 0.333, 0.205, 0.018, 0.034, steel);
    }
    return g;
  }
  function stool(x: number, z: number) {
    const g = frame(group, x, 0, z);
    obstacles.push({ x, z, w: 0.43, d: 0.43 });
    shadow(g, 0, 0, 0, 0.59, 0.59);
    for (let i = 0; i < 4; i++) {
      const leg = frame(g, 0, 0, 0, (i * pi) / 2 + pi / 4);
      cylinder(leg, 0.16, 0.292, 0, 0.017, 0.58, steel).rotation.z = 0.13;
      cylinder(leg, 0.197, 0.017, 0, 0.023, 0.034, black);
    }
    ring(g, 0, 0.206, 0, 0.17, 0.014, ink).rotation.x = pi / 2;
    cylinder(g, 0, 0.57, 0, 0.171, 0.046, ink);
    cylinder(g, 0, 0.608, 0, 0.165, 0.048, blue);
    cylinder(g, 0, 0.636, 0, 0.15, 0.01, ink);
  }
  function screwdriver(g: Group, x: number, y: number, z: number, color: string) {
    cylinder(g, x, y, z, 0.024, 0.145, color);
    cylinder(g, x, y - 0.064, z, 0.025, 0.024, ink);
    cylinder(g, x, y + 0.065, z, 0.025, 0.023, ink);
    cylinder(g, x, y - 0.14, z, 0.006, 0.128, steel);
  }
  function tools(g: Group, title: string) {
    sign(g, title, 1.92);
    box(g, 0, 1.687, -0.359, 1.94, 1.01, 0.046, ink);
    face(g, 0, 1.687, -0.334, 1.9, 0.967, pegboard);
    box(g, -0.58, 1.773, -0.283, 0.61, 0.05, 0.105, steel);
    for (let i = 0; i < 6; i++)
      screwdriver(g, -0.82 + i * 0.096, 1.86, -0.267, [yellow, red, teal][i % 3]);
    for (let i = 0; i < 3; i++) {
      const x = -0.13 + i * 0.18;
      for (const s of [-1, 1]) {
        box(
          g,
          x + s * 0.032,
          1.805,
          -0.282,
          0.036,
          0.18,
          0.034,
          [red, yellow, teal][i],
        ).rotation.z = s * 0.29;
        box(g, x - s * 0.018, 1.942, -0.282, 0.031, 0.126, 0.03, steel).rotation.z = -s * 0.2;
      }
      cylinder(g, x, 1.89, -0.26, 0.032, 0.03, steel, true);
    }
    for (let i = 0; i < 3; i++) {
      const x = 0.472 + i * 0.164;
      const l = 0.29 - i * 0.047;
      box(g, x, 1.95 - l / 2, -0.279, 0.031, l, 0.018, steel);
      for (const y of [1.95, 1.95 - l]) ring(g, x, y, -0.279, 0.036, 0.013, steel);
    }
    for (let i = 0; i < 7; i++) {
      const x = -0.81 + i * 0.27;
      box(g, x, 1.309, -0.236, 0.242, 0.134, 0.185, i % 3 ? blue : yellow);
      box(g, x, 1.379, -0.236, 0.213, 0.009, 0.162, ink);
      box(g, x, 1.32, -0.141, 0.132, 0.035, 0.005, light);
    }
  }

  // Keep the fixtures flush with the inner walls of the 5 m room. The deepest
  // wall sign extends 0.384 m behind each bench's centre.
  const wallOffset = 0.385;
  const backZ = -4.93 + wallOffset;
  const sideX = 2.43 - wallOffset;
  const sideZ = (backZ + 0.37 - 1.38) / 2;

  // Modular demonstration panels. The decorative loops are not wiring diagrams.
  const back = bench(0, backZ, 4.14, 0);
  sign(back, 'TALLER  /  ELECTRICIDAD', 2.87);
  const display = painting(256, 112, (c) => {
    c.fillStyle = '#a3c8aa';
    c.fillRect(0, 0, 256, 112);
    c.fillStyle = '#263c38';
    c.font = 'bold 78px monospace';
    c.fillText('0.00', 24, 86);
  });
  function meter(parent: Group, x: number, z: number) {
    const g = frame(parent, x, 0.922, z, -0.16);
    shadow(g, 0, 0, 0, 0.28, 0.205);
    box(g, 0, 0.139, 0, 0.173, 0.278, 0.078, yellow);
    box(g, 0, 0.145, 0.041, 0.148, 0.244, 0.01, ink);
    face(g, 0, 0.218, 0.047, 0.121, 0.056, display);
    cylinder(g, 0, 0.116, 0.057, 0.048, 0.029, steel, true);
    box(g, 0, 0.116, 0.079, 0.022, 0.068, 0.016, black).rotation.z = 0.52;
    for (const s of [-1, 1]) {
      const color = s === 1 ? red : black;
      cylinder(g, s * 0.04, 0.045, 0.063, 0.014, 0.035, color, true);
      lead(
        g,
        [
          [s * 0.04, 0.045, 0.074],
          [s * 0.07, 0.016, 0.148],
          [s * 0.155, 0.008, 0.13],
          [s * 0.21, 0.009, 0.029],
        ],
        0.006,
        color,
      );
    }
  }
  for (let i = -1; i <= 1; i++) {
    const board = frame(back, i * 1.297, 1.666, -0.337);
    box(board, 0, 0, 0, 1.22, 1.024, 0.075, ink);
    box(board, 0, 0, 0.046, 1.168, 0.969, 0.024, '#d5e1e5');
    box(board, 0, 0.406, 0.068, 1.16, 0.134, 0.023, blue);
    for (let j = 0; j <= 2; j++) {
      const x = -0.376 + j * 0.376;
      box(board, x, 0.147, 0.087, 0.316, 0.287, 0.049, light);
      if ((j + i + 3) % 3 === 0) {
        for (let k = -1; k <= 1; k++) {
          box(board, x + k * 0.089, 0.147, 0.125, 0.076, 0.2, 0.045, steel);
          box(board, x + k * 0.089, 0.156, 0.164, 0.059, 0.082, 0.03, ink);
          box(board, x + k * 0.089, 0.215, 0.152, 0.04, 0.012, 0.01, red);
        }
      } else if ((j + i + 3) % 3 === 1) {
        cylinder(board, x, 0.155, 0.128, 0.118, 0.04, ink, true);
        face(board, x, 0.155, 0.15, 0.174, 0.083, display);
      } else {
        for (let k = -1; k <= 1; k++) {
          cylinder(board, x + k * 0.093, 0.157, 0.137, 0.04, 0.044, ink, true);
          cylinder(
            board,
            x + k * 0.093,
            0.157,
            0.164,
            0.031,
            0.021,
            [red, yellow, teal][k + 1],
            true,
          );
        }
      }
      const color = [red, blue, yellow][j];
      for (const s of [-1, 1]) {
        cylinder(board, x + s * 0.121, -0.119, 0.107, 0.044, 0.089, ink, true);
        cylinder(board, x + s * 0.121, -0.119, 0.159, 0.026, 0.058, color, true);
      }
      lead(
        board,
        [
          [x - 0.121, -0.119, 0.179],
          [x - 0.125, -0.231, 0.214],
          [x, -0.321 - i * 0.037, 0.24],
          [x + 0.125, -0.231, 0.214],
          [x + 0.121, -0.119, 0.179],
        ],
        0.013,
        color,
      );
    }
  }
  for (const x of [-1.29, 0, 1.29]) {
    box(back, x, 0.916, 0, 0.955, 0.012, 0.51, mat);
    meter(back, x - 0.178, -0.029);
    for (let i = 0; i < 3; i++) {
      const thread = frame(back, x + 0.16 + i * 0.092, 0.956, 0.012);
      cylinder(thread, 0, 0.013, 0, 0.04, 0.087, [red, yellow, teal][i]);
      for (const y of [-0.028, 0.057]) cylinder(thread, 0, y, 0, 0.049, 0.01, ink);
    }
  }
  stool(0, backZ + 0.75);

  const phones = bench(-sideX, sideZ, 2.055, pi / 2);
  tools(phones, 'CELULARES');
  for (const x of [-0.49, 0.49]) {
    box(phones, x, 0.917, 0, 0.865, 0.014, 0.58, mat);
    for (let i = 0; i < 7; i++)
      box(phones, x - 0.31 + i * 0.098, 0.927, -0.213, 0.09, 0.007, 0.066, blue);
    const phone = frame(phones, x, 0.925, 0.058, 0.24);
    shadow(phone, 0, 0, 0, 0.25, 0.29);
    box(phone, 0, 0.011, 0, 0.114, 0.022, 0.211, black);
    box(phone, 0, 0.024, 0, 0.098, 0.006, 0.19, teal);
    box(phone, 0, 0.029, 0.02, 0.082, 0.007, 0.118, ink);
    box(phone, 0, 0.034, 0.021, 0.059, 0.005, 0.048, steel);
    for (const side of [-1, 1]) cylinder(phone, side * 0.021, 0.031, -0.067, 0.014, 0.014, black);
    box(phone, 0.14, 0.011, 0, 0.113, 0.016, 0.21, steel);
    box(phone, 0.14, 0.021, 0, 0.107, 0.005, 0.202, black);
    for (let i = 0; i < 2; i++) {
      const driver = frame(phones, x - 0.176 - i * 0.077, 0.949, 0.057);
      driver.rotation.x = -pi / 2;
      screwdriver(driver, 0, 0, 0, i ? red : yellow);
    }
    const arm = frame(phones, x + 0.274, 0.916, -0.23);
    cylinder(arm, 0, 0.026, 0, 0.084, 0.052, ink);
    lead(
      arm,
      [
        [0, 0.046, 0],
        [0, 0.42, 0],
        [-0.04, 0.486, 0.047],
        [-0.168, 0.43, 0.145],
      ],
      0.021,
      light,
    );
    const lens = frame(arm, -0.186, 0.424, 0.223);
    lens.rotation.x = -1.06;
    ring(lens, 0, 0, 0, 0.119, 0.021, light);
    ring(lens, 0, 0, 0.011, 0.1, 0.006, steel);
  }
  stool(-sideX + 0.646, sideZ + 0.44);

  const appliances = bench(sideX, sideZ, 2.055, -pi / 2);
  tools(appliances, 'ELECTRODOMÉSTICOS');
  const fan = frame(appliances, -0.562, 0.91, 0, 0.4);
  shadow(fan, 0, 0, 0, 0.574, 0.53);
  cylinder(fan, 0, 0.03, 0, 0.178, 0.06, light);
  cylinder(fan, 0, 0.211, -0.095, 0.036, 0.396, steel);
  cylinder(fan, 0, 0.408, -0.093, 0.086, 0.163, ink, true);
  for (let i = 0; i < 3; i++) {
    const blade = frame(fan, 0, 0.408, 0);
    blade.rotation.z = (2 * pi * i) / 3;
    mesh(blade, globe, blue, 0.034, 0.122, 0).scale.set(0.071, 0.111, 0.013);
  }
  ring(fan, 0, 0.408, 0, 0.244, 0.012, light);
  for (let i = 1; i < 5; i++) ring(fan, 0, 0.408, 0.033, i * 0.049, 0.004, steel);
  for (let i = 0; i < 9; i++)
    box(fan, 0, 0.408, 0.035, 0.006, 0.483, 0.007, steel).rotation.z = (i * pi) / 9;
  cylinder(fan, 0, 0.408, 0.049, 0.052, 0.037, light, true);
  const blender = frame(appliances, 0.525, 0.91, 0, 0.21);
  shadow(blender, 0, 0, 0, 0.46, 0.48);
  cylinder(blender, 0, 0.024, 0, 0.14, 0.048, ink);
  mesh(blender, new CylinderGeometry(0.091, 0.138, 0.175, 20), red, 0, 0.132, 0);
  cylinder(blender, 0, 0.123, 0.12, 0.034, 0.032, ink, true);
  cylinder(blender, 0, 0.225, 0, 0.096, 0.037, ink);
  mesh(blender, new CylinderGeometry(0.131, 0.078, 0.269, 12), '#add8e4', 0, 0.373, 0);
  for (let i = 0; i < 4; i++)
    box(blender, 0, 0.305 + i * 0.044, 0.092 + i * 0.0085, 0.049, 0.005, 0.006, light);
  lead(
    blender,
    [
      [0.11, 0.47, 0],
      [0.177, 0.465, 0],
      [0.172, 0.324, 0],
      [0.087, 0.298, 0],
    ],
    0.019,
    ink,
  );
  cylinder(blender, 0, 0.518, 0, 0.135, 0.032, ink);
  cylinder(blender, 0, 0.546, 0, 0.049, 0.026, light);
  // A removed motor and housing on the service tray.
  box(appliances, 0, 0.919, 0.053, 0.45, 0.018, 0.44, mat);
  cylinder(appliances, 0, 1.022, 0.019, 0.088, 0.174, steel, true);
  cylinder(appliances, 0, 1.022, 0.104, 0.073, 0.054, wood, true);
  cylinder(appliances, 0, 1.022, 0.157, 0.019, 0.076, ink, true);
  ring(appliances, 0.151, 0.945, 0.137, 0.05, 0.012, black).rotation.x = pi / 2;
  stool(sideX - 0.653, sideZ - 0.032);
  return { group, obstacles };
}
