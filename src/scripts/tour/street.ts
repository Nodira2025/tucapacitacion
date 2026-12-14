import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

type Point = [x: number, y: number, z: number];
const right = Math.PI / 2;

function texture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const sheet = document.createElement('canvas');
  sheet.width = width;
  sheet.height = height;
  draw(sheet.getContext('2d')!);
  const map = new T.CanvasTexture(sheet);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function paving(sidewalk = false) {
  const map = texture(512, 512, (c) => {
    let seed = 17;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pixels = c.createImageData(512, 512),
      rgba = pixels.data;
    for (let i = 0; i < rgba.length; i += 4) {
      const level = (sidewalk ? 182 : 83) + (random() - 0.5) * 58 + (random() - 0.5) * 34;
      rgba[i] = level + (sidewalk ? 12 : -3);
      rgba[i + 1] = level;
      rgba[i + 2] = level + (sidewalk ? -12 : 3);
      rgba[i + 3] = 255;
    }
    c.putImageData(pixels, 0, 0);
    if (sidewalk) {
      for (let x = 0; x < 512; x += 64)
        for (let y = 0; y < 512; y += 64) {
          c.fillStyle = 'rgba(61,43,29,' + random() * 0.125 + ')';
          c.fillRect(x, y, 64, 64);
          c.strokeStyle = '#fff1d987';
          c.lineWidth = 3;
          c.strokeRect(x + 2, y + 2, 60, 60);
          c.strokeStyle = '#675a52';
          c.lineWidth = 1.6;
          c.strokeRect(x, y, 64, 64);
        }
    } else {
      for (let i = 0; i < 30; i++) {
        c.fillStyle = i % 2 ? '#9d959008' : '#10080309';
        c.beginPath();
        c.ellipse(
          random() * 512,
          random() * 512,
          random() * 45,
          random() * 15,
          random(),
          0,
          2 * Math.PI,
        );
        c.fill();
      }
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(sidewalk ? 29 : 18, sidewalk ? 1 : 2);
  return new T.MeshLambertMaterial({ map });
}
function glass() {
  const map = texture(256, 256, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, '#a3bdca');
    sky.addColorStop(0.37, '#536574');
    sky.addColorStop(0.65, '#2b3843');
    sky.addColorStop(1, '#18222a');
    c.fillStyle = sky;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#131a2388';
    for (let i = 0; i < 6; i++) c.fillRect(i * 51, 67 + 21 * (i % 3), 52, 211);
    c.transform(1, 0, -0.53, 1, 0, 0);
    for (const x of [121, 164, 274]) {
      c.fillStyle = '#d5effa1c';
      c.fillRect(x, 0, x === 164 ? 62 : 9, 256);
    }
  });
  return new T.MeshPhongMaterial({ map, specular: 0x7893a4, shininess: 30, side: T.DoubleSide });
}

export function createStreet(): T.Group {
  const group = new T.Group();
  const cube = new T.BoxGeometry(),
    face = new T.PlaneGeometry(),
    tube = new T.CylinderGeometry(1, 1, 1, 6, 1, true);
  const paint = (color: number) => new T.MeshLambertMaterial({ color });
  const steel = paint(0xb2b6b8),
    iron = paint(0x30373b),
    rubber = paint(0x171b22),
    chalk = paint(0xfff7e3),
    sandstone = paint(0xc2b4a2),
    pane = glass();
  const ground = -0.89,
    sidewalk = -0.745;
  const shadow = new T.MeshBasicMaterial({
    map: texture(128, 128, (c) => {
      const tint = c.createRadialGradient(64, 64, 4, 64, 64, 64);
      tint.addColorStop(0, '#0b0810ea');
      tint.addColorStop(0.46, '#0a0a0bb4');
      tint.addColorStop(1, '#10101100');
      c.fillStyle = tint;
      c.fillRect(0, 0, 128, 128);
    }),
    transparent: true,
    depthWrite: false,
  });
  function mesh(
    target: T.Group,
    shape: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const obj = new T.Mesh(shape, m);
    obj.position.set(x, y, z);
    target.add(obj);
    return obj;
  }
  function box(
    target: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) {
    if (r) return mesh(target, mergeVertices(new RoundedBoxGeometry(w, h, d, 1, r)), m, x, y, z);
    const o = mesh(target, cube, m, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  function groundPanel(
    target: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
  ) {
    const p = mesh(target, face, m, x, y, z);
    p.rotation.x = -right;
    p.scale.set(w, d, 1);
  }
  function bar(target: T.Group, m: T.Material, r: number, a: Point, b: Point) {
    const v = new T.Vector3(...a),
      end = new T.Vector3(...b),
      mid = v.clone().lerp(end, 0.5);
    const part = mesh(target, tube, m, mid.x, mid.y, mid.z);
    part.scale.set(r, v.distanceTo(end), r);
    part.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(v).normalize());
  }
  groundPanel(group, paving(), 0, ground, 13.9, 96, 9.2);
  box(group, sandstone, 0, sidewalk - 0.08, 20.15, 96, 0.16, 3.3);
  groundPanel(group, paving(true), 0, sidewalk + 0.003, 20.15, 96, 3.3);
  box(group, steel, 0, sidewalk - 0.068, 18.55, 96, 0.149, 0.205);
  for (const z of [9.47, 18.34]) box(group, iron, 0, ground + 0.001, z, 96, 0.002, 0.318);

  // A small hatchback, modelled in metres from transverse sections along the street.
  const car = new T.Group();
  car.position.set(3.8, ground, 10.8);
  group.add(car);
  groundPanel(car, shadow, -0.07, 0.006, -0.02, 5.69, 2.78);
  groundPanel(car, shadow, 0.33, 0.007, -0.419, 5.78, 2.62);
  groundPanel(car, shadow, 0.13, 0.008, 0.07, 4.9, 2.62);
  const lacquer = new T.MeshPhongMaterial({
    color: 0xcf1729,
    specular: 0x9f7a78,
    shininess: 38,
    side: T.DoubleSide,
  });
  const lens = new T.MeshPhongMaterial({ color: 0xf9f6ea, specular: 0xfffef0, shininess: 24 });
  lens.side = T.DoubleSide;
  const rear = paint(0x8e0b18);
  // Each section holds longitudinal position, half width, sill and roof heights, and roof half width.
  const sections = [
    [-1.99, 0.646, 0.66, 0.71, 0.59],
    [-1.92, 0.769, 0.877, 0.924, 0.715],
    [-1.805, 0.826, 0.926, 1.03, 0.732],
    [-1.52, 0.848, 0.937, 1.394, 0.692],
    [-1.31, 0.854, 0.938, 1.474, 0.638],
    [-0.82, 0.861, 0.927, 1.51, 0.63],
    [-0.22, 0.865, 0.917, 1.508, 0.645],
    [0.218, 0.864, 0.904, 1.455, 0.65],
    [0.977, 0.846, 0.857, 0.957, 0.765],
    [1.149, 0.841, 0.833, 0.923, 0.748],
    [1.67, 0.828, 0.781, 0.858, 0.716],
    [1.943, 0.71, 0.673, 0.741, 0.662],
    [2.01, 0.604, 0.56, 0.626, 0.535],
  ];
  // Sweep adjacent polylines with indexed quads, retaining smooth normals across segments.
  function skin(m: T.Material, rows: Point[][]) {
    const coords: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    const stride = rows[0].length;
    rows.forEach((row, i) =>
      row.forEach(([x, y, z], j) => {
        const n = coords.length / 3;
        coords.push(x, y, z);
        uv.push(i / (rows.length - 1), j / (stride - 1));
        if (i && j) indices.push(n - stride - 1, n - 1, n, n - stride - 1, n, n - stride);
      }),
    );
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    shape.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    shape.setIndex(indices);
    shape.computeVertexNormals();
    mesh(car, shape, m, 0, 0, 0);
  }
  const hull: Point[][] = sections.map(([x, w, h, t, r]) => [
    [x, 0.192, -w * 0.893],
    [x, 0.252, -w * 0.97],
    [x, 0.56, -w],
    [x, h - 0.04, -w * 0.982],
    [x, h, -w * 0.957],
    [x, t - 0.042, -r],
    [x, t, -r * 0.87],
    [x, t + 0.026, 0],
    [x, t, r * 0.87],
    [x, t - 0.042, r],
    [x, h, w * 0.957],
    [x, h - 0.04, w * 0.982],
    [x, 0.56, w],
    [x, 0.252, w * 0.97],
    [x, 0.192, w * 0.893],
  ]);
  skin(lacquer, hull);
  for (const edge of [hull[0], hull[hull.length - 1]]) {
    const profile = new T.Shape(edge.map(([, y, z]) => new T.Vector2(-z, y)));
    mesh(car, new T.ShapeGeometry(profile), lacquer, edge[0][0], 0, 0).rotation.y = right;
  }
  for (const side of [-1, 1]) {
    const at = (x: number, y: number, z: number): Point => [x, y, side * z];
    const windows = [
      [
        [-1.59, 0.977, 0.809, 1.121, 0.76],
        [-1.3, 0.977, 0.812, 1.398, 0.675],
        [-0.81, 0.965, 0.819, 1.428, 0.681],
        [-0.358, 0.955, 0.821, 1.421, 0.686],
      ],
      [
        [-0.282, 0.947, 0.824, 1.421, 0.686],
        [0.185, 0.942, 0.822, 1.379, 0.687],
        [0.815, 0.922, 0.815, 0.969, 0.783],
      ],
    ];
    for (const window of windows)
      skin(
        pane,
        window.map(([x, bottom, z, top, tz]) => [at(x, bottom, z), at(x, top, tz)]),
      );
    bar(car, iron, 0.036, at(-0.32, 0.95, 0.822), at(-0.32, 1.43, 0.684));
    for (const [x, z] of [
      [-0.32, 0.866],
      [0.84, 0.854],
    ]) {
      const dx = x > 0 ? 0.091 : 0;
      const seam = [
        [x + dx, 0.247, z * 0.981],
        [x + dx, 0.561, z + 0.002],
        [x, 0.883, z * 0.984],
        [x, 0.933, z * 0.963],
      ];
      for (let i = 1; i < seam.length; i++) {
        const [a, b, c] = seam[i - 1],
          [e, f, g] = seam[i];
        bar(car, iron, 0.006, at(a, b, c), at(e, f, g));
      }
    }
    bar(car, iron, 0.019, at(-1.557, 0.948, 0.832), at(0.865, 0.891, 0.838));
    bar(car, iron, 0.058, at(0.658, 0.961, 0.812), at(0.625, 1.009, 0.997));
    box(car, lacquer, 0.621, 1.031, side * 0.981, 0.197, 0.116, 0.163, 0.05);
    for (const x of [-1.139, -0.129])
      box(car, iron, x, 0.81, 0.846 * side, 0.16, 0.037, 0.04, 0.015);
    box(car, rubber, 0, 0.204, 0.806 * side, 2.26, 0.064, 0.055);
    skin(lens, [
      [at(1.701, 0.695, 0.824), at(1.701, 0.752, 0.819)],
      [at(1.93, 0.558, 0.729), at(1.93, 0.711, 0.701)],
      [at(2.027, 0.512, 0.606), at(2.015, 0.61, 0.603)],
      [at(2.056, 0.49, 0.423), at(2.056, 0.581, 0.423)],
    ]);
    box(car, rear, -1.863, 0.768, side * 0.77, 0.192, 0.279, 0.139, 0.044);
  }
  // Windshield and rear glass.
  for (const [a, b, ya, yb, wa, wb] of [
    [0.258, 0.916, 1.432, 1.003, 0.618, 0.728],
    [-1.878, -1.54, 0.978, 1.398, 0.676, 0.65],
  ]) {
    const glazing: Point[][] = [-1, -0.66, 0, 0.66, 1].map((k) => [
      [a, ya + 0.047 * (1 - k * k), wa * k],
      [b, yb + 0.047 * (1 - k * k), wb * k],
    ]);
    if (ya > yb) glazing.forEach((row) => row.reverse());
    skin(pane, glazing);
  }
  bar(car, rubber, 0.014, [-1.887, 0.978, -0.013], [-1.814, 1.08, -0.391]);
  box(car, rubber, -1.983, 0.736, 0, 0.033, 0.04, 0.296, 0.014);
  for (const side of [-1, 1]) {
    box(car, rear, -1.982, 0.706, side * 0.594, 0.062, 0.121, 0.217, 0.03);
    box(car, lens, -2.015, 0.72, side * 0.606, 0.012, 0.024, 0.163, 0.006);
    box(car, iron, 2.072, 0.323, side * 0.418, 0.044, 0.053, 0.153, 0.017);
  }
  for (const [x, w] of [
    [2.004, 1.221],
    [-1.984, 1.307],
  ]) {
    box(car, lacquer, x, 0.412, 0, 0.093, 0.452, w, 0.045);
    box(car, iron, x * 1.017, 0.321, 0, 0.094, 0.158, w * 0.93, 0.043);
  }
  box(car, iron, 2.044, 0.513, 0, 0.026, 0.109, 0.764, 0.011);
  for (const y of [0.49, 0.529]) box(car, steel, 2.061, y, 0, 0.017, 0.01, 0.7);
  box(car, lacquer, -1.51, 1.42, 0, 0.173, 0.051, 1.246, 0.025);

  const tire = new T.TorusGeometry(0.251, 0.072, 7, 24);
  const disk = new T.CylinderGeometry(1, 1, 1, 20);
  for (const x of [-1.283, 1.274])
    for (const s of [-1, 1]) {
      const z = 0.845 * s;
      groundPanel(car, shadow, x, 0.012, z, 0.827, 0.511);
      function wheelPart(m: T.Material, radius: number, depth: number, offset: number) {
        const hub = mesh(car, disk, m, x, 0.321, z + offset * s);
        hub.scale.set(radius, depth, radius);
        hub.rotation.x = right;
      }
      wheelPart(rubber, 0.365, 0.026, 0.021);
      wheelPart(iron, 0.242, 0.112, 0.004);
      mesh(car, tire, rubber, x, 0.321, z);
      wheelPart(steel, 0.197, 0.016, 0.061);
      wheelPart(iron, 0.171, 0.012, 0.073);
      wheelPart(steel, 0.074, 0.015, 0.085);
      wheelPart(iron, 0.033, 0.018, 0.096);
      for (let n = 0; n < 7; n++) {
        const angle = (n * 2 * Math.PI) / 7;
        box(
          car,
          steel,
          x + 0.115 * Math.cos(angle),
          0.321 + 0.115 * Math.sin(angle),
          0.934 * s,
          0.14,
          0.041,
          0.014,
        ).rotation.z = angle;
      }
    }
  // Weathered stucco, pilasters, blinds, setback doorways and wrought-iron balconies.
  const stuccoMap = texture(128, 128, (c) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2200; i++) {
      c.fillStyle = 'rgba(76,48,30,' + (0.035 + 0.034 * Math.sin(i)) + ')';
      c.fillRect((i * 1723) % 127, (i * i * 371) % 131, 1, 2);
    }
    const edge = c.createLinearGradient(0, 0, 0, 128);
    edge.addColorStop(0, '#29221c44');
    edge.addColorStop(0.135, '#29221c00');
    edge.addColorStop(0.86, '#29221c00');
    edge.addColorStop(1, '#29221c66');
    c.fillStyle = edge;
    c.fillRect(0, 0, 128, 128);
  });
  const stucco = [0xc99e83, 0xe1dbcf, 0xf3e9cf, 0xccb597, 0xa4b7b4].map(
    (color) => new T.MeshLambertMaterial({ color, map: stuccoMap }),
  );
  const blind = paint(0x665948);
  function frontage(x: number, z: number, width: number, floors: number, style: number) {
    const facade = new T.Group();
    group.add(facade);
    facade.position.set(x, sidewalk, z);
    const h = 3.35 * floors + 0.35;
    function block(
      m: T.Material,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) {
      return box(facade, m, x, y, z, w, h, d);
    }
    block(stucco[style], 0, h / 2, 2.25, width, h, 4.5);
    if (Math.abs(x) > 21) {
      for (let level = 0; level < floors; level++) {
        block(chalk, 0, 3.35 * (level + 1), -0.1, width, 0.155, 0.271);
        for (const i of [-1, 0, 1])
          block(pane, i * 2.44, 1.71 + level * 3.35, -0.054, 1.53, 1.976, 0.116);
      }
      return;
    }
    block(sandstone, 0, 0.225, -0.062, width, 0.45, 0.125);
    block(chalk, 0, h, -0.06, width + 0.042, 0.152, 0.423);
    block(sandstone, 0, h - 0.175, -0.037, width, 0.112, 0.217);
    block(sandstone, 0.19, h + 0.341, 1.34, width * 0.627, 0.68, 2.089);
    for (const side of [-1, 1])
      block(chalk, side * (width / 2 - 0.122), h / 2, -0.065, 0.221, h, 0.159);
    const near = Math.abs(x) < 16;
    for (let level = 0; level < floors; level++) {
      const base = 3.35 * level;
      if (level) block(chalk, 0, base, -0.082, width, 0.164, 0.32);
      const balcony = level > 0 && (style === 1 || style === 3 || style === 4);
      if (balcony) {
        const span = width - 0.934;
        block(sandstone, 0, base + 0.105, -0.52, span, 0.194, 1.105);
        const lowerShadow = mesh(facade, face, shadow, 0, base - 0.169, -0.006);
        lowerShadow.scale.set(width * 1.47, 0.873, 1);
        lowerShadow.rotation.y = Math.PI;
        for (const y of [0.261, 1.164]) block(iron, 0, base + y, -0.973, span, 0.057, 0.052);
        if (near)
          for (let p = -span / 2; p < span / 2; p += 0.181)
            block(iron, p, base + 0.712, -0.973, 0.021, 0.896, 0.021);
        for (const side of [-1, 1]) {
          block(iron, (side * span) / 2, base + 0.69, -0.966, 0.045, 0.992, 0.045);
          block(iron, (side * span) / 2, base + 1.165, -0.515, 0.036, 0.056, 0.963);
        }
      }
      for (let j = 0; j < 3; j++) {
        const cx = (j - 1) * width * 0.305;
        const entry = j === 2 && !level;
        const lowest = entry ? 0.052 : balcony ? 0.207 : 0.892;
        const high = 2.731;
        const sill = base + lowest;
        const mid = base + (high + lowest) / 2;
        const w = entry ? 1.283 : width * 0.201;
        const d = high - lowest;
        block(chalk, cx, mid, -0.058, w + 0.27, d + 0.241, 0.119);
        block(iron, cx, mid, -0.119, w + 0.091, d + 0.077, 0.079);
        block(entry ? blind : pane, cx, mid, -0.169, w, d, 0.028);
        block(iron, cx, mid, -0.201, 0.054, d, 0.029);
        block(iron, cx, base + 2.228, -0.202, w, 0.047, 0.027);
        block(sandstone, cx, base + high + 0.167, -0.119, w + 0.361, 0.133, 0.313);
        if (entry) {
          block(iron, cx, base + 0.416, -0.21, w, 0.675, 0.082);
          block(steel, cx - 0.182, base + 1.125, -0.254, 0.035, 0.376, 0.043);
          block(sandstone, cx, base + 0.052, -0.325, w + 0.178, 0.101, 0.662);
        } else {
          block(chalk, cx, sill - 0.061, -0.128, w + 0.263, 0.147, 0.343);
          const cover = 0.153 + 0.133 * ((j * 3 + style + level) % 5);
          block(sandstone, cx, base + high - cover / 2, -0.204, w + 0.025, cover, 0.051);
          if (near)
            for (let k = 0.074; k < cover; k += 0.1)
              block(blind, cx, base + high - k, -0.231, w, 0.012, 0.009);
        }
        if (!level && near) {
          for (let k = -4; k <= 4; k++)
            block(iron, cx + k * w * 0.12, mid, -0.268, 0.021, d, 0.021);
          for (const y of [0.167, d - 0.174])
            block(iron, cx, sill + y, -0.267, w + 0.081, 0.042, 0.038);
        }
      }
      if (level && near && style % 2 === 1) {
        block(chalk, width * 0.158, base + 2.281, -0.25, 0.641, 0.481, 0.401);
        const fan = mesh(facade, disk, iron, width * 0.158 - 0.065, base + 2.281, -0.458);
        fan.scale.set(0.184, 0.02, 0.184);
        fan.rotation.x = right;
      }
    }
    groundPanel(facade, shadow, 0, 0.008, -0.437, width * 1.45, 3.26);
    for (const side of [-1, 1])
      groundPanel(facade, shadow, side * (width / 2 - 0.122), 0.011, -0.246, 0.973, 1.084);
  }
  // Slight changes of frontage line and parapet height along the block.
  for (let i = -3; i <= 3; i++) {
    const style = (i + 7) % 5;
    frontage(i * 8.4, 21.49 + (i % 2) * 0.121, 8.4, [3, 2, 2, 3, 2][style], style);
  }
  // Concrete utility columns and sagging overhead cables at the far curb.
  for (let i = -1; i <= 1; i++) {
    const x = -5.89 + i * 19;
    bar(group, sandstone, 0.137, [x, sidewalk, 19.184], [x, 7.114, 19.184]);
    box(group, iron, x, 6.846, 19.184, 0.095, 0.094, 1.427);

    for (const dz of [-0.53, 0, 0.53]) {
      const at = (t: number): Point => [x + t * 19, 6.896 - 3.25 * t * (1 - t), 19.184 + dz];
      for (let j = 0; j < 6; j++) bar(group, rubber, 0.011, at(j / 6), at((j + 1) / 6));
    }
  }
  // Distant block closes the vista at either end without additional lights or draw calls.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = side * (26.7 + 0.19 * j),
        z = 11.997 + j * 5.33,
        h = [5.61, 8.24, 7.9][j];
      box(group, stucco[j], x, h / 2 + ground, z, 2.7, h, 5.39);
      for (let k = 0; k < 2; k++) {
        box(group, chalk, x - side * 1.37, 2.64 * k + 1.79, z, 0.166, 0.157, 5.426);
        for (const pos of [-1, 1])
          box(group, pane, x - side * 1.382, 2.64 * k + 0.776, z + pos * 1.25, 0.084, 1.595, 1.082);
      }
    }
  }
  return group;
}
