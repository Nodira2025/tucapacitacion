import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';

type Point = [number, number, number];
type Section = [height: number, depth: number, halfWidth: number, sideRise: number, wrap: number];

// Sweep a curved cross-section from the front lip of the seat up the backrest.
// Two skins and a closed edge keep the shell convincing even from behind.
function shell(rows: Section[], thickness: number) {
  const xyz: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  const across = 8;
  const stride = across + 1,
    size = stride * rows.length;
  function quad(a: number, b: number, c: number, d: number) {
    index.push(a, b, c, a, c, d);
  }
  for (const side of [0, 1]) {
    rows.forEach(([y, z, w, rise, wrap], row) => {
      const prev = rows[Math.max(0, row - 1)],
        next = rows[Math.min(rows.length - 1, row + 1)];
      const dz = next[1] - prev[1],
        dy = next[0] - prev[0];
      const offset = (thickness * side) / Math.hypot(dz, dy);
      for (let i = 0; i <= across; i++) {
        const u = (i * 2) / across - 1;
        xyz.push(w * u, y + rise * u * u + dz * offset, z + wrap * u * u - dy * offset);
        uv.push(i / across, row / (rows.length - 1));
        const k = xyz.length / 3 - 1;
        if (!row || !i) continue;
        if (side) quad(k - stride - 1, k - 1, k, k - stride);
        else quad(k - stride - 1, k - stride, k, k - 1);
      }
    });
  }
  for (let i = 1; i <= across; i++) {
    quad(i, i - 1, size + i - 1, size + i);
    const j = size - stride + i;
    quad(j - 1, j, j + size, j + size - 1);
  }
  for (let j = stride; j < size; j += stride) {
    quad(j - stride, j, j + size, j + size - stride);
    const k = j + across;
    quad(k, k - stride, k + size - stride, k + size);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function paint(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

// One texture for every machine. Keyboard, touchpad and screen details cost just two quads.
function equipment() {
  const map = paint(1024, 1024, (c) => {
    function rect(x: number, y: number, w: number, h: number, color: string) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
    const gradient = c.createLinearGradient(0, 0, 512, 288);
    gradient.addColorStop(0, '#03153f');
    gradient.addColorStop(0.58, '#1547d3');
    gradient.addColorStop(1, '#40bafa');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 512, 288);
    for (let i = 0; i < 14; i++) {
      c.strokeStyle = 'rgba(160,227,255,.5)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(0, 235 + i * 3);
      c.bezierCurveTo(220, 200 - i * 6, 310, 320 - i * 4, 512, 65 + i * 6);
      c.stroke();
    }
    c.font = 'bold 39px Arial';
    c.fillStyle = '#fff';
    c.fillText('Tu Capacitación', 106, 143);
    rect(108, 161, 65, 5, '#fe3855');
    rect(0, 267, 512, 21, '#0a204a');
    for (let i = 0; i < 8; i++)
      rect(175 + 22 * i, 273, 11, 10, ['#5fc3fd', '#e1edff', '#ffaa5c'][i % 3]);

    // Dark editor, syntax highlighting and project pane.
    rect(512, 0, 512, 288, '#12213a');
    rect(512, 0, 106, 284, '#0c172d');
    rect(512, 0, 512, 23, '#24344d');
    rect(512, 274, 512, 14, '#1782c2');
    for (let i = 0; i < 15; i++) {
      const y = 36 + i * 15;
      rect(526, y, 6, 6, '#5391c4');
      rect(539, y, 30 + ((19 * i) % 40), 5, '#667ca0');
      const x = 647 + (i % 5) * 15;
      rect(x, y, 36, 6, ['#f093cd', '#6ed7ee', '#81aeff'][i % 3]);
      rect(x + 44, y, 48 + ((i * 23) % 75), 6, '#c7d9f6');
      rect(x + 182, y, (i * 29) % 96, 6, '#53dda0');
    }

    // Light document workspace.
    rect(0, 288, 512, 288, '#d6dfed');
    rect(0, 288, 512, 26, '#224699');
    rect(0, 314, 512, 18, '#fff');
    rect(106, 342, 300, 234, '#fff');
    rect(139, 370, 143, 10, '#1547ba');
    for (let i = 0; i < 6; i++) rect(139, 398 + 13 * i, 233 - (i % 3) * 21, 5, '#a2aec2');
    for (let i = 0; i < 7; i++) {
      const h = 23 + ((i * 17) % 53);
      rect(143 + 32 * i, 555 - h, 23, h, i === 4 ? '#e22544' : '#2865d7');
    }

    rect(512, 288, 512, 288, '#545d69');
    rect(528, 302, 480, 164, '#10151c');
    for (let row = 0; row < 6; row++)
      for (let j = 0; j < 15; j++) {
        if (row === 5 && j > 3 && j < 10) continue;
        const x = 532 + j * 31.5,
          y = 305 + row * 26.5;
        const w = row === 5 && j === 3 ? 217 : 28;
        rect(x, y, w, 23, '#353e49');
        rect(x + 6, y + 6, 5, 3, '#c7d2de');
      }
    rect(694, 478, 147, 88, '#292e35');
    rect(696, 480, 143, 84, '#606976');

    rect(0, 576, 300, 448, '#fafafa');
    rect(31, 607, 112, 11, '#1e4cb5');
    rect(31, 626, 64, 4, '#e22544');
    for (let i = 0; i < 17; i++) rect(31, 665 + i * 18, 228 - (i % 4) * 8, 4, '#b3bdcb');
  });
  map.anisotropy = 4;
  function tile(x: number, y: number, w: number, h: number) {
    const g = new PlaneGeometry();
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(
        i,
        (x + 2 + uv.getX(i) * (w - 4)) / 1024,
        1 - (y + 2 + (1 - uv.getY(i)) * (h - 4)) / 1024,
      );
    }
    return g;
  }
  return {
    material: new MeshBasicMaterial({ map, toneMapped: false }),
    screens: [tile(0, 0, 512, 288), tile(512, 0, 512, 288), tile(0, 288, 512, 288)],
    keyboard: tile(512, 288, 512, 288),
    paper: tile(0, 576, 300, 448),
  };
}

export function createFurniture() {
  const black = new MeshPhongMaterial({ color: 0x181c23, specular: 0x343841, shininess: 42 });
  const graphite = new MeshPhongMaterial({ color: 0x343943, specular: 0x242832, shininess: 24 });
  const white = new MeshPhongMaterial({ color: 0xf4f3ed, shininess: 24 });
  const wood = new MeshPhongMaterial({ color: 0xd4a272, shininess: 14 });
  const silver = new MeshPhongMaterial({ color: 0xa6aeb7, specular: 0x828995, shininess: 48 });
  const blue = new MeshPhongMaterial({ color: 0x193f99 });
  const red = new MeshPhongMaterial({ color: 0xcc2638 });
  const print = equipment();
  const shadow = new MeshBasicMaterial({
    map: paint(64, 64, (c) => {
      const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, 'rgba(0,0,0,0.39)');
      gradient.addColorStop(0.42, 'rgba(0,0,0,0.22)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gradient;
      c.fillRect(0, 0, 64, 64);
    }),
    transparent: true,
    depthWrite: false,
  });
  const cube = new BoxGeometry(),
    plane = new PlaneGeometry();
  const tube = new CylinderGeometry(1, 1, 1, 8),
    tapered = new CylinderGeometry(1, 0.63, 1, 9);
  const round = new CylinderGeometry(1, 1, 1, 24),
    oval = new SphereGeometry(1, 12, 8);
  const up = new Vector3(0, 1, 0),
    delta = new Vector3();
  const signs = [-1, 1];

  function mesh(
    g: Group,
    geometry: BufferGeometry,
    mat: Material,
    x: number,
    y: number,
    z: number,
  ) {
    const part = new Mesh(geometry, mat);
    part.position.set(x, y, z);
    g.add(part);
    return part;
  }
  function box(
    g: Group,
    mat: Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) {
    const m = mesh(g, cube, mat, x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  function rod(
    g: Group,
    mat: Material,
    r: number,
    [x, y, z]: Point,
    [a, b, c]: Point,
    shape: BufferGeometry = tube,
  ) {
    const m = mesh(g, shape, mat, (a + x) / 2, (b + y) / 2, (c + z) / 2);
    delta.set(a - x, b - y, c - z);
    m.scale.set(r, delta.length(), r);
    m.quaternion.setFromUnitVectors(up, delta.normalize());
    return m;
  }
  function flat(
    g: Group,
    geometry: BufferGeometry,
    w: number,
    d: number,
    x: number,
    y: number,
    z: number,
    material: Material = print.material,
  ) {
    const surface = mesh(g, geometry, material, x, y, z);
    surface.rotation.x = -Math.PI / 2;
    surface.scale.set(w, d, 1);
    return surface;
  }
  function shade(g: Group, w: number, d: number, x = 0, z = 0, y = 0.003) {
    flat(g, plane, w, d, x, y, z, shadow);
  }

  function laptop(g: Group, x: number, z: number, angle: number, screen: number) {
    const pc = new Group();
    g.add(pc);
    pc.position.set(x, 0.75, z);
    pc.rotation.y = angle;
    shade(pc, 0.49, 0.33, 0, 0, 0.001);
    box(pc, black, 0.354, 0.013, 0.232, 0, 0.007, 0);
    flat(pc, print.keyboard, 0.348, 0.228, 0, 0.014, 0);
    rod(pc, graphite, 0.008, [-0.153, 0.015, -0.107], [0.153, 0.015, -0.107]);
    const lid = new Group();
    pc.add(lid);
    lid.position.set(0, 0.014, -0.107);
    lid.rotation.x = -0.23;
    box(lid, graphite, 0.354, 0.21, 0.009, 0, 0.105, 0);
    box(lid, black, 0.351, 0.206, 0.002, 0, 0.105, 0.005);
    mesh(lid, print.screens[screen], print.material, 0, 0.108, 0.0064).scale.set(0.336, 0.189, 1);
    box(lid, silver, 0.043, 0.012, 0.001, 0, 0.105, -0.005);
  }

  function studentDesk(withComputers = true) {
    const g = new Group();
    shade(g, 2.06, 1.03);
    box(g, graphite, 1.65, 0.029, 0.62, 0, 0.7355, 0);
    box(g, black, 1.643, 0.018, 0.614, 0, 0.719, 0);
    for (const s of signs) {
      for (const t of signs) {
        const x = 0.766 * s,
          z = 0.254 * t;
        box(g, black, 0.037, 0.722, 0.037, x, 0.361, z);
        box(g, graphite, 0.04, 0.023, 0.04, x, 0.0115, z);
        shade(g, 0.2, 0.17, x, z);
      }
      box(g, black, 0.032, 0.053, 0.5, 0.766 * s, 0.68, 0);
      box(g, black, 0.032, 0.032, 0.5, 0.766 * s, 0.19, 0);
      box(g, black, 1.53, 0.053, 0.032, 0, 0.68, 0.254 * s);
    }
    box(g, black, 1.53, 0.032, 0.03, 0, 0.19, -0.254);
    if (!withComputers) {
      for (const sign of signs) {
        const x = sign * 0.41,
          z = sign * 0.055;
        box(g, sign > 0 ? blue : red, 0.251, 0.013, 0.327, x, 0.757, z);
        box(g, white, 0.236, 0.011, 0.315, x, 0.768, z);
        flat(g, print.paper, 0.226, 0.301, x, 0.774, z);
        rod(
          g,
          sign > 0 ? red : blue,
          0.006,
          [x + 0.085, 0.784, z + 0.115],
          [x + 0.026, 0.784, z - 0.027],
        );
      }
      return g;
    }
    laptop(g, -0.414, 0.023, 0.02, 0);
    laptop(g, 0.414, 0.003, -0.047, 1);
    return g;
  }

  function stationery(g: Group, x: number, z: number) {
    shade(g, 0.17, 0.15, x, z, 0.752);
    rod(g, graphite, 0.042, [x, 0.75, z], [x, 0.845, z], round);
    rod(g, black, 0.038, [x, 0.845, z], [x, 0.846, z], round);
    for (let i = 0; i < 6; i++) {
      const a = Math.cos(i * 2),
        b = Math.sin(i * 2);
      rod(
        g,
        [red, blue, wood, silver][i % 4],
        0.004,
        [x, 0.76, z],
        [x + a * 0.046, 0.89 + (i % 3) * 0.017, z + b * 0.046],
      );
    }
  }
  function officeDesk(width: number, depth: number, mat: Material) {
    const g = new Group();
    shade(g, width * 1.28, depth * 1.7);
    box(g, mat, width, 0.036, depth, 0, 0.732, 0);
    for (const s of signs) {
      const x = (width / 2 - 0.055) * s;
      box(g, mat, 0.035, 0.707, depth - 0.058, x, 0.361, 0);
      for (const t of signs) {
        const z = t * (depth / 2 - 0.065);
        box(g, black, 0.033, 0.009, 0.047, x, 0.0045, z);
        shade(g, 0.22, 0.32, x, z);
      }
    }
    box(g, mat, width - 0.14, 0.39, 0.026, 0, 0.521, -depth / 2 + 0.076);
    return g;
  }
  function teacherDesk(withComputer = true) {
    const g = officeDesk(1.4, 0.65, graphite);
    // Drawer fronts and inset pulls.
    box(g, black, 0.345, 0.425, 0.522, -0.455, 0.501, -0.006);
    for (let i = 0; i < 3; i++) {
      box(g, graphite, 0.34, 0.136, 0.017, -0.455, 0.641 - i * 0.142, 0.263);
      box(g, silver, 0.118, 0.01, 0.016, -0.455, 0.66 - i * 0.142, 0.276);
    }
    if (withComputer) {
      shade(g, 0.42, 0.34, 0, -0.143, 0.751);
      box(g, black, 0.245, 0.017, 0.155, 0, 0.759, -0.143);
      box(g, graphite, 0.06, 0.24, 0.044, 0, 0.872, -0.17);
      box(g, black, 0.498, 0.298, 0.027, 0, 1.006, -0.136);
      mesh(g, print.screens[2], print.material, 0, 1.011, -0.121).scale.set(0.476, 0.268, 1);
      box(g, black, 0.409, 0.016, 0.133, 0, 0.759, 0.119);
      const keys = print.keyboard.clone();
      const uv = keys.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) if (uv.getY(i) < 0.5) uv.setY(i, 1 - 470 / 1024);
      flat(g, keys, 0.405, 0.13, 0, 0.768, 0.119);
      box(g, black, 0.166, 0.002, 0.182, 0.314, 0.751, 0.114);
      mesh(g, oval, graphite, 0.311, 0.759, 0.12).scale.set(0.035, 0.021, 0.056);
    } else {
      for (let i = 0; i < 3; i++) {
        box(g, i === 1 ? red : blue, 0.226, 0.032, 0.31, 0.095, 0.767 + i * 0.035, -0.02);
        box(g, white, 0.219, 0.023, 0.305, 0.101, 0.768 + i * 0.035, -0.02);
      }
    }
    stationery(g, 0.484, -0.186);
    box(g, blue, 0.22, 0.014, 0.302, -0.447, 0.757, 0.051);
    flat(g, print.paper, 0.21, 0.29, -0.447, 0.765, 0.051);
    rod(g, red, 0.005, [-0.41, 0.772, 0.087], [-0.379, 0.772, -0.058]);
    return g;
  }
  function receptionDesk() {
    const g = officeDesk(1.6, 0.72, white);
    laptop(g, 0.025, 0.064, -0.05, 2);
    stationery(g, 0.47, -0.073);
    const x = -0.509;
    shade(g, 0.49, 0.48, x, 0, 0.752);
    for (const s of signs) {
      box(g, graphite, 0.009, 0.174, 0.326, x + s * 0.127, 0.839, 0);
    }
    for (let i = 0; i < 3; i++) {
      const y = 0.764 + i * 0.067;
      box(g, graphite, 0.264, 0.009, 0.335, x, y, 0);
      box(g, i === 1 ? red : blue, 0.23, 0.007, 0.305, x, y + 0.009, 0);
      box(g, white, 0.212, 0.026, 0.296, x, y + 0.025, 0);
      flat(g, print.paper, 0.21, 0.295, x, y + 0.039, 0);
    }
    // Upright folders with paper spine labels.
    for (let i = 0; i < 3; i++) {
      const bx = 0.644 + 0.041 * i;
      box(g, i === 1 ? red : blue, 0.039, 0.3, 0.234, bx, 0.9, -0.158);
      box(g, white, 0.026, 0.102, 0.002, bx, 0.939, -0.04);
      box(g, black, 0.012, 0.012, 0.002, bx, 0.808, -0.04);
    }
    return g;
  }

  function blackChair() {
    const g = new Group();
    shade(g, 0.71, 0.68);
    const seat = shell(
      [
        [0.436, 0.207, 0.17, 0, 0],
        [0.452, 0.199, 0.201, 0.004, 0],
        [0.458, 0.163, 0.211, 0.008, 0],
        [0.444, -0.04, 0.21, 0.015, 0],
        [0.449, -0.142, 0.2, 0.01, 0],
        [0.451, -0.17, 0.164, 0, 0],
      ],
      0.031,
    );
    mesh(g, seat, graphite, 0, 0, 0);
    for (const s of signs) {
      const x = s * 0.19;
      rod(g, black, 0.013, [x, 0.012, 0.195], [x, 0.42, 0.147]);
      rod(g, black, 0.013, [x, 0.012, -0.203], [x, 0.419, -0.14]);
      rod(g, black, 0.013, [x, 0.416, -0.14], [x, 0.823, -0.203]);
      rod(g, black, 0.013, [x, 0.414, -0.145], [x, 0.414, 0.157]);
      rod(g, black, 0.01, [-0.19, 0.41, s * 0.136], [0.19, 0.41, s * 0.136]);
      for (const z of [0.195, -0.203]) {
        rod(g, graphite, 0.014, [x, 0, z], [x, 0.02, z]);
        shade(g, 0.118, 0.118, x, z);
      }
    }
    // The institute's tubular chairs have four slender, curved cross rails.
    const rail = new TorusGeometry(0.36, 0.009, 5, 6, 1.12);
    rail.rotateZ(Math.PI * 1.5 - 0.56);
    rail.rotateX(Math.PI / 2);
    for (let i = 0; i < 4; i++) mesh(g, rail, black, 0, 0.585 + i * 0.076, 0.138 - i * 0.012);
    return g;
  }
  function eamesChair() {
    const g = new Group();
    shade(g, 0.72, 0.72);
    const molded = shell(
      [
        [0.43, 0.246, 0.148, 0, -0.018],
        [0.45, 0.238, 0.202, 0.001, -0.012],
        [0.456, 0.193, 0.225, 0.013, 0],
        [0.45, 0.07, 0.232, 0.026, 0],
        [0.439, -0.061, 0.218, 0.056, 0.014],
        [0.449, -0.133, 0.192, 0.068, 0.02],
        [0.486, -0.171, 0.174, 0.043, 0.032],
        [0.546, -0.18, 0.167, 0.018, 0.039],
        [0.659, -0.207, 0.181, 0.002, 0.043],
        [0.768, -0.247, 0.192, -0.009, 0.038],
        [0.807, -0.257, 0.173, -0.016, 0.03],
        [0.827, -0.262, 0.127, -0.012, 0.019],
        [0.832, -0.264, 0.076, -0.004, 0.01],
      ],
      0.012,
    );
    mesh(g, molded, white, 0, 0, 0);
    for (const s of signs)
      for (const t of signs) {
        const x = 0.192 * s,
          z = 0.187 * t;
        rod(g, wood, 0.02, [x, 0.01, z], [0.118 * s, 0.415, 0.116 * t], tapered);
        rod(g, black, 0.014, [x, 0, z], [x, 0.016, z]);
        rod(g, black, 0.019, [0.118 * s, 0.404, 0.116 * t], [0.118 * s, 0.439, 0.116 * t]);
        rod(g, black, 0.004, [0.16 * s, 0.182, 0.156 * t], [-0.117 * s, 0.411, 0.117 * t]);
        rod(g, black, 0.004, [0.16 * s, 0.182, 0.156 * t], [0.117 * s, 0.411, -0.117 * t]);
        shade(g, 0.13, 0.13, x, z);
      }
    return g;
  }
  function waitingChair() {
    const g = new Group();
    shade(g, 0.79, 0.74);
    const seat = shell(
      [
        [0.414, 0.235, 0.184, 0, 0],
        [0.449, 0.224, 0.224, 0.003, 0],
        [0.455, 0.178, 0.234, 0.006, 0],
        [0.448, -0.141, 0.226, 0.01, 0],
        [0.436, -0.191, 0.198, 0.004, 0],
      ],
      0.065,
    );
    const back = shell(
      [
        [0.49, -0.156, 0.191, 0, 0.034],
        [0.511, -0.148, 0.214, 0, 0.035],
        [0.662, -0.178, 0.222, 0, 0.043],
        [0.792, -0.214, 0.218, 0, 0.037],
        [0.823, -0.23, 0.183, 0, 0.034],
      ],
      0.05,
    );
    mesh(g, seat, graphite, 0, 0, 0);
    mesh(g, back, graphite, 0, 0, 0);
    for (const s of signs) {
      const x = 0.239 * s;
      rod(g, black, 0.015, [x, 0.012, -0.219], [x, 0.389, -0.17]);
      rod(g, black, 0.015, [x, 0.012, 0.208], [x, 0.602, 0.158]);
      rod(g, black, 0.015, [x, 0.381, -0.171], [x, 0.381, 0.18]);
      rod(g, black, 0.015, [x, 0.381, -0.17], [x, 0.598, -0.187]);
      box(g, black, 0.051, 0.028, 0.4, x, 0.604, 0);
      rod(g, black, 0.014, [-0.239, 0.386, s * 0.15], [0.239, 0.386, s * 0.15]);
      rod(g, black, 0.014, [s * 0.143, 0.38, -0.15], [s * 0.143, 0.666, -0.213]);
      for (const z of [0.208, -0.219]) {
        rod(g, graphite, 0.016, [x, 0, z], [x, 0.022, z]);
        shade(g, 0.13, 0.13, x, z);
      }
    }
    return g;
  }

  function wallFan() {
    const g = new Group();
    box(g, black, 0.117, 0.184, 0.042, 0, -0.089, 0.021);
    rod(g, black, 0.023, [0, -0.145, 0.031], [0, -0.049, 0.164]);
    rod(g, graphite, 0.067, [0, 0, 0.083], [0, 0, 0.207], round);
    rod(g, black, 0.025, [0, 0, 0.185], [0, 0, 0.241], round);
    const outline = new Shape();
    outline.moveTo(-0.014, 0.018);
    outline.bezierCurveTo(-0.115, 0.083, -0.094, 0.188, -0.032, 0.205);
    outline.quadraticCurveTo(0.053, 0.226, 0.087, 0.171);
    outline.bezierCurveTo(0.108, 0.129, 0.008, 0.122, 0.014, 0.018);
    outline.closePath();
    const blade = new ShapeGeometry(outline, 5);
    blade.rotateY(0.18);
    for (let i = 0; i < 4; i++)
      mesh(g, blade, graphite, 0, 0, 0.221).rotation.z = (i * Math.PI) / 2;
    const rim = new TorusGeometry(0.236, 0.004, 4, 32);
    const wire = new CylinderGeometry(1, 1, 1, 4, 1, true);
    mesh(g, rim, black, 0, 0, 0.221);
    mesh(g, rim, black, 0, 0, 0.26).scale.set(0.72, 0.72, 0.72);
    mesh(g, rim, black, 0, 0, 0.277).scale.set(0.42, 0.42, 0.42);
    for (let i = 0; i < 28; i++) {
      const a = (i * Math.PI) / 14;
      const pt = (r: number, z: number): Point => [r * Math.cos(a), r * Math.sin(a), z];
      rod(g, black, 0.0018, pt(0.038, 0.288), pt(0.17, 0.26), wire);
      rod(g, black, 0.0018, pt(0.17, 0.26), pt(0.236, 0.221), wire);
      if (i % 2 === 0) rod(g, black, 0.0021, pt(0.06, 0.163), pt(0.236, 0.221), wire);
    }
    rod(g, black, 0.047, [0, 0, 0.272], [0, 0, 0.296], round);
    rod(g, silver, 0.035, [0, 0, 0.296], [0, 0, 0.298], round);
    return g;
  }

  // Only build each design once. Clones share GPU buffers and textures.
  function repeated(build: () => Group) {
    let template: Group;
    return () => (template ??= build()).clone();
  }
  return {
    studentDesk: repeated(studentDesk),
    studyTable: repeated(() => studentDesk(false)),
    teachingTable: repeated(() => teacherDesk(false)),
    teacherDesk: repeated(teacherDesk),
    receptionDesk: repeated(receptionDesk),
    blackChair: repeated(blackChair),
    eamesChair: repeated(eamesChair),
    waitingChair: repeated(waitingChair),
    wallFan: repeated(wallFan),
  };
}
