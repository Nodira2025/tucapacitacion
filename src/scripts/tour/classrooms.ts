import * as T from 'three';
import type { createFurniture } from './furniture';
import type { Classroom } from './places';
import type { Barrier } from './navigation';
import { createSchoolFurniture } from './school-furniture';
import { createCeiling } from './classroom-ceiling';
import { createPosters } from './classroom-posters';
const pi = Math.PI;
const dark = '#1f1d1e';
const ivory = '#f7f6f1';
type Material = string | T.Material;
type Point = [number, number, number];

function texture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d')!);
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function boardSurface() {
  const map = texture(960, 640, (c) => {
    const gloss = c.createLinearGradient(0, 0, 260, 640);
    gloss.addColorStop(0, '#d0cfc6');
    gloss.addColorStop(0.45, '#f4f5ef');
    gloss.addColorStop(1, '#dfded5');
    c.fillStyle = gloss;
    c.fillRect(0, 0, 960, 640);
    c.lineCap = 'round';
    c.strokeStyle = '#89908e06';
    for (let i = 0; i < 96; i++) {
      const x = (i * 391) % 840,
        y = (i * 73) % 630;
      c.lineWidth = 10 + (i % 28);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 140, y + 16 * Math.sin(i));
      c.stroke();
    }
    // The enamel retains faint horizontal wipe marks and a soft reflection.
    for (let i = 0; i < 53; i++) {
      c.strokeStyle = i % 3 ? '#58575209' : '#ffffff17';
      c.lineWidth = 1 + (i % 6);
      const x = (i * 139) % 813,
        y = (i * 47) % 586;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + 33, y + 16, x + 75, y + 17, x + 108, y + 8);
      c.stroke();
    }
    c.fillStyle = '#ffffff93';
    c.transform(1, -0.17, 0.6, 1, 0, 0);
    c.fillRect(525, 235, 143, 9);
    c.fillRect(522, 254, 147, 5);
  });
  return new T.MeshPhongMaterial({ map, shininess: 90, specular: 0x474742, emissive: 0x373734 });
}

export function createClassrooms(furniture: ReturnType<typeof createFurniture>) {
  const school = createSchoolFurniture();
  const cube = new T.BoxGeometry(),
    panel = new T.PlaneGeometry();
  const paints = new Map<string, T.Material>();
  function paint(m: Material) {
    if (typeof m !== 'string') return m;
    if (!paints.has(m))
      paints.set(m, new T.MeshPhongMaterial({ color: m, shininess: 21, specular: 0x121212 }));
    return paints.get(m)!;
  }
  function add(parent: T.Group, child: T.Group, x: number, z: number, yaw = 0, y = 0) {
    child.position.set(x, y, z);
    child.rotation.y = yaw;
    parent.add(child);
    return child;
  }
  function box(
    p: T.Group,
    m: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const obj = new T.Mesh(d === 0 ? panel : cube, paint(m));
    obj.scale.set(w, h, d || 1);
    obj.position.set(x, y, z);
    p.add(obj);
    return obj;
  }
  function cord(p: T.Group, points: Point[]) {
    const path = new T.CatmullRomCurve3(points.map((a) => new T.Vector3(...a)));
    p.add(new T.Mesh(new T.TubeGeometry(path, 20, 0.006, 5, false), paint('#292728')));
  }
  const darkGlass = new T.MeshBasicMaterial({
    map: texture(512, 288, (c) => {
      const g = c.createLinearGradient(40, 0, 450, 288);
      g.addColorStop(0, '#1f1e23');
      g.addColorStop(0.45, '#15151a');
      g.addColorStop(1, '#262529');
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 288);
      c.fillStyle = '#ffffff08';
      c.transform(1, 0, -0.62, 1, 0, 0);
      c.fillRect(369, 0, 87, 288);
    }),
  });
  const glazing = new T.MeshPhongMaterial({
    color: 0xbec6c7,
    transparent: true,
    opacity: 0.135,
    depthWrite: false,
    shininess: 60,
    side: T.DoubleSide,
  });
  const occlusion = new T.MeshBasicMaterial({
    map: texture(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 6, 64, 64, 64);
      g.addColorStop(0, '#24160791');
      g.addColorStop(0.51, '#24160746');
      g.addColorStop(1, '#24160700');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
    transparent: true,
    depthWrite: false,
  });
  // A thin rectangular penumbra where a wall-mounted object stands off the plaster.
  const recess = new T.MeshBasicMaterial({
    map: texture(256, 192, (c) => {
      c.fillStyle = '#211d198e';
      c.filter = 'blur(7px)';
      c.fillRect(18, 19, 220, 154);
    }),
    transparent: true,
    depthWrite: false,
  });
  const plainBoard = boardSurface();
  const steel = '#999996';
  function shadow(p: T.Group, x: number, z: number, w: number, d: number) {
    box(p, occlusion, x, 0.005, z, w, d, 0).rotation.x = -pi / 2;
  }
  function whiteboard(g: T.Group, x: number, w: number, h: number) {
    const b = add(g, new T.Group(), x, -4.903, 0, 1.605);
    box(b, recess, 0.014, -0.028, -0.023, w * 1.19, h * 1.26, 0);
    box(b, steel, 0, 0, 0, w, h, 0.036);
    box(b, plainBoard, 0, 0, 0.02, w - 0.029, h - 0.029, 0);
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        box(b, dark, s * (w / 2 - 0.017), t * (h / 2 - 0.018), 0.013, 0.038, 0.04, 0.029);
    box(b, steel, w * 0.315, -h / 2, 0.045, w * 0.25, 0.021, 0.061);
    box(b, dark, w * 0.35, -h / 2 + 0.032, 0.059, 0.104, 0.041, 0.043);
    box(b, '#304687', w * 0.22, -h / 2 + 0.022, 0.056, 0.116, 0.022, 0.018);
  }
  function socket(p: T.Group, x: number, y: number) {
    box(p, ivory, x, y, 0.025, 0.113, 0.081, 0.042);
    for (const s of [-1, 1]) {
      box(p, '#7d7c7b', x + s * 0.014, y + 0.008, 0.048, 0.004, 0.016, 0.004).rotation.z = s * 0.39;
    }
    box(p, '#7d7c7b', x, y - 0.014, 0.048, 0.004, 0.013, 0.004);
  }
  function tv(g: T.Group, x: number, y: number) {
    const t = add(g, new T.Group(), x, -4.927);
    box(t, recess, 0.012, y - 0.049, 0.004, 1.32, 0.854, 0);
    box(t, dark, 0, y, 0.063, 0.28, 0.265, 0.118);
    box(t, '#111113', 0, y, 0.112, 1.058, 0.609, 0.059);
    box(t, darkGlass, 0, y, 0.143, 1.028, 0.578, 0);
    box(t, steel, 0, y - 0.295, 0.144, 0.054, 0.004, 0.003);
    box(t, '#ad3334', 0.458, y - 0.294, 0.145, 0.011, 0.005, 0.003);
    socket(t, -0.48, y - 0.472);
    cord(t, [
      [0.27, y - 0.166, 0.085],
      [0.24, y - 0.51, 0.1],
      [-0.02, y - 0.69, 0.079],
      [-0.41, y - 0.55, 0.05],
      [-0.48, y - 0.47, 0.066],
    ]);
    cord(t, [
      [0.36, y - 0.23, 0.085],
      [0.4, y - 0.423, 0.096],
      [0.232, y - 0.587, 0.062],
      [0.14, y - 0.291, 0.067],
    ]);
  }
  function fan(g: T.Group, x: number, y: number, z: number, yaw = 0) {
    const mount = add(g, new T.Group(), x, z, yaw);
    const f = add(mount, furniture.wallFan(), 0, 0, 0, y);
    f.scale.setScalar(1.29);
    f.rotation.x = 0.145;
    box(mount, ivory, 0, y - 0.153, 0.028, 0.14, 0.156, 0.055);
    cord(mount, [
      [0.03, y - 0.085, 0.11],
      [0.052, y - 0.325, 0.051],
      [0.042, 0.85, 0.038],
      [0.012, 0.66, 0.06],
    ]);
    socket(mount, 0.012, 0.66);
    box(mount, occlusion, 0.075, y - 0.13, 0.008, 0.996, 0.996, 0);
  }

  return (config: Classroom) => {
    const { kind, ceiling, door } = config;
    const group = new T.Group(),
      obstacles: Barrier[] = [];
    const block = (x: number, z: number, w: number, d: number) => obstacles.push({ x, z, w, d });
    group.add(createCeiling(ceiling));
    // The low painted band, conduit and outlets run above the tile skirting.
    for (const sign of [-1, 1]) {
      const side = add(group, new T.Group(), sign * 2.428, -2.5, (-sign * pi) / 2);
      box(side, '#e9e7e2', 0, 1.122, 0.004, 4.858, 0.022, 0.01);
      if (kind !== 'standard') {
        socket(side, -1.05, 0.655);
        if (kind !== 'class') box(side, ivory, -1.05, 1.69, 0.005, 0.022, 2.08, 0.016);
      }
      if (kind === 'class') {
        box(side, ivory, 0, 2.59, 0.041, 4.855, 0.103, 0.08);
        box(side, '#e3e3df', 0, 2.477, 0.029, 4.855, 0.039, 0.057);
      }
    }
    if (kind === 'workshop' || kind === 'standard') {
      // A small printed classroom notice held up with clear tape.
      const notice = new T.MeshLambertMaterial({
        map: texture(256, 362, (c) => {
          c.fillStyle = '#f5f4ed';
          c.fillRect(0, 0, 256, 362);
          c.fillStyle = '#48484a';
          c.textAlign = 'center';
          c.font = 'bold 17px Arial';
          c.fillText('Cuidado del aula', 128, 52);
          c.font = '14px Arial';
          [
            'Al terminar la clase,',
            'dejá tu lugar limpio',
            'y las sillas en orden.',
            'Gracias por cuidar',
            'este espacio.',
          ].forEach((line, i) => c.fillText(line, 128, 105 + i * 26 + (i > 2 ? 29 : 0)));
          c.fillStyle = '#345174';
          c.fillRect(38, 301, 180, 2);
          c.font = 'bold 12px Arial';
          c.fillText('TU CAPACITACIÓN', 128, 325);
        }),
      });
      const sheet = add(group, new T.Group(), -2.422, -2.811, pi / 2, 1.416);
      sheet.rotation.z = 0.022;
      box(sheet, recess, 0, -0.005, 0, 0.245, 0.368, 0);
      box(sheet, notice, 0, 0, 0.003, 0.21, 0.297, 0);
      for (const y of [-0.149, 0.149]) box(sheet, '#deddd3', 0, y, 0.004, 0.053, 0.018, 0.001);
    }
    box(group, '#e8e5dc', 0, 1.125, -4.922, 4.857, 0.023, 0.012);
    if (kind === 'class' || kind === 'standard') {
      // Both leaves open inwards. Keep their glass, frame and swept footprint
      // out of the clear width of the doorway.
      for (const s of [-1, 1]) {
        const leaf = add(group, new T.Group(), door + s * 0.735, -0.438, pi / 2 - s * 0.143);
        box(leaf, dark, 0, 0.344, 0, 0.687, 0.655, 0.041);
        for (const sign of [-1, 1]) {
          box(leaf, '#302e2f', 0, 0.354, sign * 0.024, 0.524, 0.462, 0.01);
          box(leaf, dark, sign * 0.322, 1.121, 0, 0.043, 2.192, 0.047);
        }
        for (let i = 0; i < 4; i++) box(leaf, dark, 0, 0.657 + i * 0.514, 0, 0.681, 0.035, 0.05);
        box(leaf, dark, 0, 1.43, 0, 0.022, 1.53, 0.039);
        box(leaf, glazing, 0, 1.43, 0, 0.621, 1.529, 0);
        box(leaf, steel, 0.296, 0.985, 0, 0.028, 0.139, 0.07);
        box(leaf, steel, 0.256, 0.998, s * 0.057, 0.121, 0.021, 0.027);
        block(door + s * 0.735, -0.438, 0.157, 0.696);
      }
    }
    function desk(
      x: number,
      z: number,
      width: number,
      count: number,
      angle = 0,
      white = false,
      pc = false,
      d = 0.64,
    ) {
      const row = add(group, school.table(width, white, d), x, z, angle);
      const turned = Math.abs(Math.sin(angle)) > 0.5;
      block(x, z, turned ? d : width, turned ? width : d);
      shadow(row, 0, 0, width * 1.47, d * 1.83);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          shadow(row, a * (width / 2 - 0.043), b * (d / 2 - 0.046), 0.173, 0.17);
      for (let j = 0; j < count; j++) {
        const offset = width * ((j + 0.5) / count - 0.5);
        const seat = d / 2 + 0.14 + 0.057 * Math.sin(j * 7 + x + z);
        const chair = add(row, school.chair(), offset, seat, 0.095 * Math.sin(9 * j + x * 7 - z));
        for (const side of [-1, 1])
          for (const front of [-1, 1]) shadow(chair, side * 0.204, front * 0.219, 0.104, 0.106);
        block(
          x + offset * Math.cos(angle) + seat * Math.sin(angle),
          z + seat * Math.cos(angle) - offset * Math.sin(angle),
          turned ? 0.51 : 0.465,
          turned ? 0.465 : 0.51,
        );
        shadow(row, offset, seat, 0.69, 0.7);
        if (pc) {
          const laptop = furniture.notebook(j % 2);
          laptop.position.x = offset;
          laptop.rotation.y = 0.055 * Math.cos(x + j * 5);
          row.add(laptop);
        }
      }
      return row;
    }

    if (kind === 'class' || kind === 'computer') {
      const computers = kind === 'computer';
      whiteboard(group, computers ? 0.298 : 0, 1.37, 0.948);
      fan(group, -1.51, 2.266, -4.92);
      if (computers) tv(group, -1.247, 1.577);
      else add(group, createPosters(), 0, -0.49);
      for (const z of computers ? [-1.24, -2.51, -3.77] : [-1.64, -3.09])
        desk(-1.269, z, 2.061, 3, 0, false, computers);
      desk(2.028, -1.798, 1.51, 2, -pi / 2, true);
      desk(2.028, -3.505, 1.83, 2, -pi / 2, false, computers);
      const teacher = desk(
        computers ? 1.021 : -1.406,
        computers ? -4.597 : -4.54,
        computers ? 1.28 : 1.693,
        0,
        pi,
        false,
        false,
        0.54,
      );
      if (computers) {
        const pc = furniture.notebook(2);
        pc.rotation.y = pi - 0.16;
        teacher.add(pc);
        add(group, school.chair(), 0.799, -4.148, -0.25);
        shadow(group, 0.799, -4.148, 0.79, 0.78);
        block(0.799, -4.148, 0.52, 0.51);
      }
    } else if (kind === 'workshop') {
      tv(group, -1.184, 1.92);
      whiteboard(group, 0.696, 1.842, 1.109);
      // Long, clear work surfaces with a central aisle from the offset door.
      desk(-0.966, -1.526, 2.542, 4);
      desk(-1.03, -3.048, 2.512, 4);
      desk(2.046, -2.376, 1.95, 3, -pi / 2);
      desk(-0.914, -4.527, 2.282, 0, pi);
    } else {
      const entry = add(group, new T.Group(), door, -0.077, pi);
      box(entry, ivory, 0, 2.563, 0.132, 1.116, 0.316, 0.255);
      box(entry, '#dddedb', 0, 2.573, 0.263, 1.082, 0.005, 0.004);
      box(entry, '#838381', 0, 2.447, 0.242, 0.989, 0.045, 0.05);
      box(entry, ivory, 0, 2.437, 0.273, 0.967, 0.015, 0.036).rotation.x = -0.41;
      cord(entry, [
        [0.476, 2.452, 0.161],
        [0.715, 2.346, 0.039],
        [0.841, 2.398, 0.038],
        [1.104, 2.39, 0.032],
      ]);
      fan(entry, 1.565, 2.242, 0.005);
      box(entry, ivory, 0, 2.328, 0.019, 4.752, 0.033, 0.03);
      box(entry, ivory, 0.949, 1.919, 0.015, 0.025, 0.844, 0.025);
      box(entry, ivory, 1.103, 2.573, 0.019, 0.025, 0.775, 0.026);
      socket(entry, 0.949, 1.498);
      // The doorway, column, drop beam and split unit belong to the building.
      // Leave space behind the last row and in front of the board.
      box(group, '#f4f1eb', 0, 2.795, -4.119, 4.862, 0.39, 0.335);
      box(group, '#dbd9d2', 0, 2.619, -3.946, 4.86, 0.031, 0.014);
      box(group, '#efede7', 1.864, 1.301, -4.129, 0.448, 2.607, 0.452);
      box(group, '#e2e1db', 1.864, 1.124, -4.129, 0.46, 0.022, 0.464);
      box(group, '#ab9c85', 1.864, 0.046, -4.129, 0.46, 0.092, 0.464);
      block(1.864, -4.129, 0.46, 0.464);
      shadow(group, 1.864, -4.129, 1.02, 1.002);
      whiteboard(group, -0.23, 1.91, 1.109);
      desk(-1.465, -4.525, 1.593, 0, pi, true, false, 0.565);
      desk(-1.278, -1.606, 2.097, 3, 0, true);
      desk(-1.315, -3.109, 2.007, 3);
      desk(1.545, -1.626, 1.482, 2);
      desk(1.548, -3.088, 1.503, 2);
    }
    return { group, obstacles };
  };
}
