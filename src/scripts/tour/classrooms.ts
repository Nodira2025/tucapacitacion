import * as T from 'three';
import type { createFurniture } from './furniture';
import type { Classroom } from './places';
import type { Barrier } from './navigation';
import { createSchoolFurniture } from './school-furniture';
import { createCeiling } from './classroom-ceiling';
import { createPosters } from './classroom-posters';
import { createSalon } from './salon';
import { createWorkshop } from './workshop';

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

function boardSurface(workshop: boolean) {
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
    if (workshop) {
      c.strokeStyle = '#525967aa';
      c.fillStyle = '#4a5160b0';
      c.lineWidth = 2;
      c.font = 'italic 28px cursive';
      c.fillText('Práctica en el taller', 78, 120);
      c.strokeRect(84, 138, 210, 1);
      ['Medir', 'Revisar', 'Probar'].forEach((t, i) => {
        const x = 85 + i * 274;
        c.strokeRect(x, 230, 174, 96);
        c.fillText(t, x + 32, 290);
        if (i < 2) {
          c.beginPath();
          c.moveTo(x + 182, 276);
          c.lineTo(x + 261, 276);
          c.lineTo(x + 246, 263);
          c.moveTo(x + 261, 276);
          c.lineTo(x + 246, 289);
          c.stroke();
        }
      });
    }
    c.fillStyle = '#ffffff93';
    c.transform(1, -0.17, 0.6, 1, 0, 0);
    c.fillRect(525, 235, 143, 9);
    c.fillRect(522, 254, 147, 5);
  });
  return new T.MeshPhongMaterial({ map, shininess: 52, specular: 0x434341, emissive: 0x555552 });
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
  const plainBoard = boardSurface(false);
  const practiceBoard = boardSurface(true);
  const steel = '#999996';
  function shadow(p: T.Group, x: number, z: number, w: number, d: number) {
    box(p, occlusion, x, 0.005, z, w, d, 0).rotation.x = -pi / 2;
  }
  function whiteboard(g: T.Group, x: number, w: number, h: number, practice = false) {
    const b = add(g, new T.Group(), x, -4.903, 0, 1.605);
    box(b, steel, 0, 0, 0, w, h, 0.036);
    box(b, practice ? practiceBoard : plainBoard, 0, 0, 0.02, w - 0.029, h - 0.029, 0);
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
      if (kind !== 'salon') {
        socket(side, -1.05, 0.655);
        if (kind !== 'class') box(side, ivory, -1.05, 1.69, 0.005, 0.022, 2.08, 0.016);
      }
      if (kind === 'class') {
        box(side, ivory, 0, 2.59, 0.041, 4.855, 0.103, 0.08);
        box(side, '#e3e3df', 0, 2.477, 0.029, 4.855, 0.039, 0.057);
      }
    }
    box(group, '#e8e5dc', 0, 1.125, -4.922, 4.857, 0.023, 0.012);
    if (kind === 'class' || kind === 'salon') {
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
        const seat = d / 2 + 0.12 + 0.046 * Math.sin(j * 7 + x + z);
        add(row, school.chair(), offset, seat, 0.063 * Math.sin(9 * j + x * 7 - z));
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
      tv(group, -1.125, 1.942);
      whiteboard(group, 0.725, 1.842, 1.109, true);
      desk(-0.154, -2.296, 1.789, 3);
      desk(-0.154, -3.556, 1.789, 3);
      desk(2.035, -2.877, 1.947, 3, -pi / 2);
      desk(0.923, -4.542, 1.465, 0, pi);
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
      desk(-1.253, -1.56, 2.092, 3, 0, true);
      desk(-1.365, -2.911, 1.84, 3);
      desk(2.065, -2.15, 2.187, 0, -pi / 2, true);
      box(group, steel, 2.413, 1.587, -2.15, 0.026, 1.108, 2.288);
    }
    if (kind === 'salon' || kind === 'workshop') {
      const tools = kind === 'salon' ? createSalon() : createWorkshop();
      group.add(tools.group);
      obstacles.push(...tools.obstacles);
    }
    return { group, obstacles };
  };
}
