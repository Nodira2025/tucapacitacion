import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Barrier } from './navigation';

const pi = Math.PI;
type Point = [number, number, number];

function art(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
  transparent = false,
) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d')!);
  const map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map, transparent, depthWrite: !transparent });
}

// A static reflection keeps both mirrors inexpensive on mobile.
function reflection() {
  return art(384, 512, (c) => {
    const glass = c.createLinearGradient(0, 0, 0, 512);
    ['#778287', '#d3d5ce', '#e1ded0', '#9caaab'].forEach((v, i) => glass.addColorStop(i / 3, v));
    c.fillStyle = glass;
    c.fillRect(0, 0, 384, 512);
    c.fillStyle = '#e3e9e6';
    c.fillRect(30, 100, 324, 9);
    c.fillStyle = '#f2fbff';
    c.fillRect(132, 53, 126, 18);
    // The mirrors reflect an interior wall, the stock shelf and the ceiling light.
    c.fillStyle = '#897562';
    c.fillRect(0, 283, 138, 9);
    for (let i = 0; i < 5; i++) {
      const x = 8 + 26 * i,
        h = 42 + (i % 3) * 10;
      c.fillStyle = ['#657f7f', '#a68463', '#565e63'][i % 3];
      c.fillRect(x, 283 - h, 18, h);
      c.fillStyle = '#4b5559';
      c.fillRect(x + 4, 275 - h, 10, 8);
      c.fillStyle = '#e6e6dc';
      c.fillRect(x, 252, 18, 12);
    }
    c.fillStyle = '#52626e';
    c.fillRect(42, 465, 302, 47);
    c.beginPath();
    c.roundRect(113, 393, 158, 112, 18);
    c.fill();
    c.fillStyle = '#394856';
    c.fillRect(167, 367, 50, 52);
    c.beginPath();
    c.roundRect(131, 338, 122, 57, 13);
    c.fill();
    c.fillStyle = '#f5fcff46';
    c.transform(1, 0, -0.46, 1, 0, 0);
    c.fillRect(147, 0, 61, 512);
    c.fillRect(219, 0, 14, 512);
    c.fillRect(385, 0, 115, 512);
  });
}

export function createSalon(): { group: T.Group; obstacles: Barrier[] } {
  const backWall = -4.93,
    sideWall = 2.43;
  const group = new T.Group(),
    obstacles: Barrier[] = [];
  const finish = (color: number, specular = 0x272727, shininess = 27) =>
    new T.MeshPhongMaterial({ color, specular, shininess });
  const leather = finish(0x23242a, 0x464044, 22),
    dark = finish(0x111319);
  const chrome = finish(0xbac5cb, 0xffffff, 53),
    brass = finish(0xb9884f, 0xe1af63, 38);
  const timber = finish(0x915936),
    white = finish(0xfaf6ee),
    amber = finish(0x9d4f1e),
    mint = finish(0x408d88);
  const light = new T.MeshBasicMaterial({ color: 0xfff3c9 });
  const unit = new T.BoxGeometry(),
    face = new T.PlaneGeometry();
  const round = new T.CylinderGeometry(1, 1, 1, 16),
    rodShape = new T.CylinderGeometry(1, 1, 1, 8);
  const ball = new T.SphereGeometry(1, 12, 8);
  const pads = new Map<string, T.BufferGeometry>();
  function mesh(
    parent: T.Group,
    geom: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
  ) {
    const m = new T.Mesh(geom, mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }
  function box(
    p: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    return mesh(p, unit, m, x, y, z, w, h, d);
  }
  function pad(p: T.Group, x: number, y: number, z: number, w: number, h: number, d: number) {
    const id = [w, h, d].join();
    if (!pads.has(id))
      pads.set(
        id,
        mergeVertices(new RoundedBoxGeometry(w, h, d, 1, Math.min(0.049, h * 0.4, d * 0.4))),
      );
    return mesh(p, pads.get(id)!, leather, x, y, z);
  }
  function cyl(p: T.Group, m: T.Material, x: number, y: number, z: number, r: number, h: number) {
    return mesh(p, round, m, x, y, z, r, h, r);
  }
  function bar(p: T.Group, m: T.Material, a: Point, b: Point, r: number) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a));
    const o = mesh(
      p,
      rodShape,
      m,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      v.length(),
      r,
    );
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
  }
  function at(x: number, z: number, yaw = 0) {
    const g = new T.Group();
    group.add(g);
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    return g;
  }
  function block(x: number, z: number, w: number, d: number) {
    obstacles.push({ x, z, w, d });
  }
  const shade = art(
    64,
    64,
    (c) => {
      const fade = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      fade.addColorStop(0, '#140c09bd');
      fade.addColorStop(0.52, '#140c0959');
      fade.addColorStop(1, '#140c0900');
      c.fillStyle = fade;
      c.fillRect(0, 0, 64, 64);
    },
    true,
  );
  function shadow(g: T.Group, w: number, d: number, z = 0) {
    mesh(g, face, shade, 0, 0.003, z, w, d).rotation.x = -pi / 2;
  }
  function chair(x: number, yaw: number) {
    const z = backWall + 1.61;
    const g = at(x, z, yaw);
    shadow(g, 1.37, 1.31, 0.055);
    cyl(g, dark, 0, 0.022, 0, 0.325, 0.043);
    cyl(g, chrome, 0, 0.052, 0, 0.319, 0.034);
    cyl(g, dark, 0, 0.074, 0, 0.224, 0.019);
    cyl(g, chrome, 0, 0.091, 0, 0.196, 0.018);
    cyl(g, leather, 0, 0.195, 0, 0.104, 0.208);
    cyl(g, chrome, 0, 0.336, 0, 0.072, 0.195);
    cyl(g, dark, 0, 0.421, 0, 0.186, 0.075);
    box(g, chrome, 0, 0.477, 0, 0.582, 0.042, 0.555);
    pad(g, 0, 0.563, 0, 0.592, 0.146, 0.557);
    pad(g, 0, 0.861, -0.261, 0.579, 0.532, 0.116).rotation.x = -0.12;
    // Quilted upholstery, chrome wrap and height-adjustable headrest.
    for (let i = -3; i <= 3; i++) {
      pad(g, i * 0.075, 0.872, -0.208, 0.072, 0.418, 0.038).rotation.x = -0.12;
      pad(g, i * 0.075, 0.631, 0.014, 0.072, 0.025, 0.457);
    }
    box(g, chrome, 0, 1.152, -0.306, 0.094, 0.146, 0.023);
    pad(g, 0, 1.232, -0.289, 0.309, 0.154, 0.121);
    for (const s of [-1, 1]) {
      bar(g, chrome, [s * 0.293, 0.468, 0.172], [s * 0.359, 0.796, 0.183], 0.027);
      bar(g, chrome, [s * 0.291, 0.47, -0.18], [s * 0.357, 0.793, -0.181], 0.027);
      box(g, chrome, s * 0.352, 0.796, 0, 0.108, 0.035, 0.51);
      pad(g, s * 0.353, 0.839, 0.008, 0.115, 0.075, 0.522);
      bar(g, chrome, [s * 0.192, 0.446, 0.172], [s * 0.192, 0.214, 0.617], 0.019);
      bar(g, chrome, [s * 0.124, 0.25, 0], [s * 0.124, 0.147, -0.425], 0.014);
    }
    bar(g, chrome, [-0.124, 0.147, -0.425], [0.124, 0.147, -0.425], 0.017);
    box(g, chrome, 0, 0.222, 0.618, 0.5, 0.036, 0.204);
    for (let i = -4; i <= 4; i++) box(g, dark, i * 0.05, 0.244, 0.618, 0.038, 0.012, 0.179);
    pad(g, 0, 0.387, 0.325, 0.462, 0.23, 0.091).rotation.x = -0.37;
    block(x, z, 0.91, 0.93);
    block(x + 0.535 * Math.sin(yaw), z + 0.535 * Math.cos(yaw), 0.65, 0.53);
  }
  chair(-1.035, 2.74);
  chair(1.035, -0.445);

  const mirror = reflection();
  const products = [amber, white, mint, dark, white];
  function bottle(g: T.Group, x: number, y: number, z: number, i: number) {
    const m = products[i % 5],
      r = 0.031 + (i % 3) * 0.005,
      h = 0.112 + ((i * 7) % 5) * 0.021;
    cyl(g, m, x, y + h / 2, z, r, h);
    cyl(g, i % 5 === 1 ? dark : white, x, y + h * 0.48, z, r + 0.001, h * 0.35);
    cyl(g, brass, x, y + h * 0.34, z, r + 0.002, 0.006);
    cyl(g, m, x, y + h + 0.01, z, r * 0.72, 0.022);
    cyl(g, dark, x, y + h + 0.039, z, r * 0.52, 0.041);
    if (i % 2 === 0) box(g, dark, x - 0.014, y + h + 0.063, z, 0.064, 0.012, 0.014);
  }
  const dryerHead = new T.CylinderGeometry(0.04, 0.067, 0.151, 16);
  function station(x: number, side: number) {
    const g = at(x, backWall + 0.019);
    box(g, dark, 0, 1.519, 0.03, 1.414, 2.016, 0.056);
    for (let i = -12; i <= 12; i++) box(g, timber, i * 0.056, 1.716, 0.071, 0.041, 1.59, 0.032);
    box(g, brass, 0, 1.739, 0.093, 1.046, 1.398, 0.038);
    box(g, light, 0, 1.739, 0.117, 1.023, 1.374, 0.02);
    mesh(g, face, mirror, 0, 1.739, 0.131, 0.983, 1.334);
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const h = 1.149 + i * 0.196;
        cyl(g, brass, s * 0.615, h, 0.116, 0.047, 0.054).rotation.x = pi / 2;
        mesh(g, ball, light, s * 0.615, h, 0.162, 0.043, 0.043, 0.043);
      }
    box(g, leather, 0, 0.757, 0.221, 1.485, 0.297, 0.402);
    box(g, timber, 0, 0.926, 0.242, 1.536, 0.058, 0.465);
    box(g, brass, 0, 0.907, 0.479, 1.53, 0.008, 0.01);
    for (const s of [-1, 1]) {
      box(g, dark, s * 0.359, 0.762, 0.435, 0.699, 0.234, 0.02);
      box(g, brass, s * 0.359, 0.779, 0.457, 0.174, 0.018, 0.03);
    }
    shadow(g, 1.96, 0.875, 0.422);
    for (let i = 0; i < 5; i++)
      bottle(g, side * (0.684 - i * 0.105), 0.956, 0.3, i + (side === 1 ? 2 : 0));
    // Hair dryer in its bracket, nozzle pointing inward.
    const px = -0.514 * side;
    bar(g, dark, [px, 0.969, 0.29], [px, 1.174, 0.265], 0.027);
    cyl(g, leather, px, 1.168, 0.26, 0.076, 0.159).rotation.z = pi / 2;
    mesh(g, dryerHead, dark, px + 0.147 * side, 1.168, 0.26).rotation.z = (-side * pi) / 2;
    cyl(g, chrome, px + 0.075 * side, 1.168, 0.26, 0.078, 0.014).rotation.z = pi / 2;
    cyl(g, brass, px, 1.028, 0.286, 0.046, 0.05);
    box(g, dark, 0, 0.961, 0.344, 0.413, 0.009, 0.197);
    const ring = new T.TorusGeometry(0.018, 0.004, 5, 12);
    for (const s of [-1, 1]) {
      mesh(g, ring, chrome, -0.141, 0.974, 0.344 + s * 0.021).rotation.x = pi / 2;
      bar(g, chrome, [-0.124, 0.973, 0.344 + s * 0.021], [0.051, 0.977, 0.344 - s * 0.026], 0.005);
    }
    box(g, white, 0.138, 0.977, 0.344, 0.013, 0.011, 0.156);
    for (let i = 0; i < 14; i++) box(g, white, 0.12, 0.977, 0.275 + i * 0.01, 0.033, 0.008, 0.004);
    block(x, g.position.z + 0.236, 1.546, 0.5);
  }
  station(-1.09, -1);
  station(1.09, 1);

  // Striped cylinder, brass end caps and opal globe.
  const stripe = art(256, 512, (c) => {
    c.fillStyle = '#fff6e4';
    c.fillRect(0, 0, 256, 512);
    for (let i = -1; i < 4; i++) {
      c.strokeStyle = '#cc263b';
      c.lineWidth = 47;
      c.beginPath();
      c.moveTo(0, i * 192);
      c.lineTo(256, i * 192 - 192);
      c.stroke();
      c.strokeStyle = '#1b4294';
      c.beginPath();
      c.moveTo(0, i * 192 + 96);
      c.lineTo(256, i * 192 - 96);
      c.stroke();
    }
    const g = c.createLinearGradient(0, 0, 256, 0);
    for (const a of [0, 0.5, 1]) {
      g.addColorStop(a, '#13111c99');
      if (a < 1) {
        g.addColorStop(a + 0.16, '#ffffff22');
        g.addColorStop(a + 0.19, '#ffffffc2');
        g.addColorStop(a + 0.22, '#ffffff22');
      }
    }
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 512);
  });
  const back = at(0, backWall);
  box(back, dark, 0, 1.721, 0.058, 0.228, 1.176, 0.068);
  for (const y of [1.315, 2.127]) {
    box(back, brass, 0, y, 0.158, 0.08, 0.076, 0.274);
    cyl(back, brass, 0, y, 0.308, 0.152, 0.103);
    cyl(back, dark, 0, y + (y < 1.5 ? -0.06 : 0.06), 0.308, 0.136, 0.032);
  }
  cyl(back, stripe, 0, 1.721, 0.308, 0.121, 0.737);
  mesh(back, ball, light, 0, 2.287, 0.308, 0.115, 0.115, 0.115);
  block(0, backWall + 0.237, 0.38, 0.448);
  const heading = art(1024, 128, (c) => {
    c.fillStyle = '#16151a';
    c.fillRect(0, 0, 1024, 128);
    c.textAlign = 'center';
    c.fillStyle = '#f8d5a1';
    c.font = 'bold 52px Georgia';
    c.fillText('BARBERÍA   ·   PELUQUERÍA', 512, 83, 970);
    c.strokeStyle = '#c59d5f';
    c.lineWidth = 3;
    c.strokeRect(9, 9, 1006, 110);
  });
  box(back, timber, 0, 2.705, 0.062, 2.344, 0.299, 0.097);
  mesh(back, face, heading, 0, 2.705, 0.115, 2.335, 0.292);

  // Ceramic shampoo basin with a recessed drain, mixer tap and hand shower.
  const wash = at(sideWall - 0.408, -2.18, -pi / 2);
  shadow(wash, 1.093, 0.805);
  box(wash, leather, 0, 0.38, -0.06, 0.586, 0.742, 0.418);
  box(wash, chrome, 0, 0.072, -0.06, 0.604, 0.054, 0.432);
  const contour = [
    [0, -0.157],
    [0.188, -0.147],
    [0.29, -0.077],
    [0.323, 0.051],
    [0.319, 0.083],
    [0.29, 0.096],
    [0.274, 0.073],
    [0.24, -0.039],
    [0.13, -0.092],
    [0, -0.097],
  ];
  const ceramic = new T.LatheGeometry(
    contour.map(([x, y]) => new T.Vector2(x, y)),
    32,
  );
  mesh(wash, ceramic, white, 0, 0.835, 0, 1.161, 1, 1);
  cyl(wash, chrome, 0, 0.742, 0, 0.042, 0.009);
  cyl(wash, dark, 0, 0.749, 0, 0.022, 0.009);
  pad(wash, 0, 0.923, 0.289, 0.209, 0.051, 0.073);
  bar(wash, chrome, [0, 0.914, -0.275], [0, 1.085, -0.275], 0.021);
  bar(wash, chrome, [0, 1.085, -0.275], [0, 1.085, -0.095], 0.021);
  bar(wash, chrome, [0, 1.085, -0.095], [0, 1.045, -0.095], 0.021);
  for (const s of [-1, 1]) cyl(wash, chrome, s * 0.12, 0.951, -0.258, 0.037, 0.068);
  block(wash.position.x, wash.position.z, 0.748, 0.816);
  for (const h of [1.343, 1.79]) {
    box(wash, timber, 0, h, -0.289, 1.044, 0.047, 0.18);
    for (let i = 0; i < 8; i++)
      bottle(wash, i * 0.122 - 0.427, h + 0.024, -0.293, i + (h > 1.5 ? 2 : 0));
  }

  // A physical colour chart for practical training and a towel station.
  const display = at(-sideWall + 0.013, -2.55, pi / 2);
  const colors = art(512, 512, (c) => {
    c.fillStyle = '#fbf5e9';
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#15151b';
    c.textAlign = 'center';
    c.font = 'bold 35px Arial';
    c.fillText('COLORIMETRÍA', 256, 55);
    for (let i = 0; i < 48; i++) {
      const x = 24 + (i % 8) * 60,
        y = 83 + Math.floor(i / 8) * 70;
      c.fillStyle =
        'hsl(' +
        (8 + Math.floor(i / 8) * 6) +
        ', ' +
        (20 + (i % 3) * 16) +
        '%, ' +
        (10 + (i % 8) * 9) +
        '%)';
      c.beginPath();
      c.roundRect(x, y, 43, 47, 11);
      c.fill();
      c.fillStyle = '#14141a';
      c.font = '13px Arial';
      c.fillText(1 + (i % 8) + '.' + Math.floor(i / 8), x + 21, y + 63);
    }
  });
  box(display, dark, 0, 1.814, 0.034, 1.129, 1.129, 0.051);
  mesh(display, face, colors, 0, 1.814, 0.063, 1.08, 1.08);
  box(display, timber, 0, 0.922, 0.225, 1.247, 0.06, 0.43);
  for (const s of [-1, 1]) box(display, leather, 0.575 * s, 0.47, 0.217, 0.042, 0.876, 0.39);
  for (const h of [0.133, 0.511]) {
    box(display, dark, 0, h, 0.214, 1.181, 0.042, 0.381);
    for (let i = -2; i <= 2; i++) {
      cyl(
        display,
        i % 2 === 0 ? white : mint,
        i * 0.217,
        h + 0.118,
        0.229,
        0.093,
        0.364,
      ).rotation.x = pi / 2;
      cyl(display, leather, i * 0.217, h + 0.118, 0.414, 0.024, 0.008).rotation.x = pi / 2;
    }
  }
  for (let i = 0; i < 8; i++) bottle(display, i * 0.14 - 0.49, 0.952, 0.219, i);
  shadow(display, 1.656, 0.769, 0.394);
  block(display.position.x + 0.227, display.position.z, 0.45, 1.254);
  return { group, obstacles };
}
