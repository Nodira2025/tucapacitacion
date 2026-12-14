import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { createFurniture } from './furniture';
import { createSchoolFurniture } from './school-furniture';
import type { Barrier } from './navigation';

const turn = Math.PI / 2;
function print(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const sheet = document.createElement('canvas');
  sheet.width = w;
  sheet.height = h;
  draw(sheet.getContext('2d')!);
  const map = new T.CanvasTexture(sheet);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map });
}

// Tongue and groove cedar, with reflected light around each pendant.
function ceiling() {
  return print(1024, 1024, (c) => {
    let seed = 831;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < 1024; y += 16) {
      c.fillStyle = 'hsl(17 35% ' + (29 + 10 * random()) + '%)';
      c.fillRect(0, y, 1024, 16);
      for (let i = 1; i < 16; i++) {
        c.strokeStyle = random() > 0.5 ? '#ffcc9726' : '#31120543';
        c.beginPath();
        for (let x = 0; x <= 1024; x += 12)
          c.lineTo(x, y + i + 1.3 * Math.sin(x / 80 + y + i * 0.15) + random());
        c.stroke();
      }
      c.fillStyle = '#341e15';
      c.fillRect(0, y, 1024, 1.4);
      c.fillStyle = '#d1998250';
      c.fillRect(0, y + 1.4, 1024, 0.8);
    }
    for (const y of [264, 758]) {
      const glow = c.createRadialGradient(502, y, 0, 502, y, 365);
      glow.addColorStop(0, '#ffd2a363');
      glow.addColorStop(1, '#ffc59600');
      c.fillStyle = glow;
      c.fillRect(0, 0, 1024, 1024);
    }
    for (let i = 0; i < 4; i++) {
      const ao = c.createLinearGradient(0, 0, 0, 96);
      ao.addColorStop(0, '#180c0799');
      ao.addColorStop(1, '#180c0700');
      c.fillStyle = ao;
      c.fillRect(0, 0, 1024, 96);
      c.translate(1024, 0);
      c.rotate(turn);
    }
  });
}
function certificate() {
  return print(450, 950, (c) => {
    c.fillStyle = '#101a46';
    c.fillRect(0, 0, 450, 950);
    c.fillStyle = '#922231';
    c.fillRect(0, 201, 450, 151);
    c.textAlign = 'center';
    c.font = 'bold 39px Arial';
    c.fillStyle = '#ffe7a6';
    c.fillText('CERTIFICACIÓN', 225, 262);
    c.fillText('NACIONAL', 225, 311);
    c.textAlign = 'left';
    c.font = 'bold 26px Arial';
    c.fillStyle = 'white';
    ['SALUD', 'TÉCNICA', 'ADMINISTRATIVA', 'BELLEZA', 'INFORMÁTICA'].forEach((s, i) =>
      c.fillText('• ÁREA ' + s, 29, 423 + i * 58),
    );
    c.fillRect(27, 718, 396, 82);
    c.fillStyle = '#101a46';
    c.font = 'bold 29px Arial';
    c.fillText('CÁMARA ARGENTINA', 65, 770, 330);
    c.fillStyle = 'white';
    c.font = '25px Arial';
    c.fillText('www.tucapacitacion.com', 82, 884);
  });
}

export function createReception(
  furniture: ReturnType<typeof createFurniture>,
  brand: T.Material,
  inPerson: T.Material,
  virtual: T.Material,
) {
  const logo = brand.clone();
  if (logo instanceof T.MeshBasicMaterial) logo.alphaTest = 0.2;
  const group = new T.Group(),
    obstacles: Barrier[] = [],
    posters: T.Mesh[] = [];
  const cube = new T.BoxGeometry(),
    face = new T.PlaneGeometry(),
    roll = new T.CylinderGeometry(1, 1, 1, 20);
  const enamel = (color: number) => new T.MeshPhongMaterial({ color, shininess: 31 });
  const ink = enamel(0x1e2027),
    ivory = enamel(0xfaf8f0),
    steel = enamel(0xb6b9b9),
    navy = enamel(0x244587),
    red = enamel(0xb32738),
    pink = enamel(0xc33690),
    oak = enamel(0xe1cfb4),
    paper = enamel(0xfafaff);
  // A pale melamine finish with vertical grain and shaded panel edges.
  oak.map = print(512, 256, (c) => {
    c.fillStyle = 'white';
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 512; i++) {
      c.strokeStyle = 'rgba(104,71,42,' + (0.056 + 0.048 * Math.sin(i * 2.78)) + ')';
      c.beginPath();
      for (let y = 0; y <= 256; y += 8) c.lineTo(i + 1.25 * Math.sin(y / 71 + i * 0.2), y);
      c.stroke();
    }
    const shade = c.createLinearGradient(0, 0, 0, 256);
    shade.addColorStop(0, '#4629143a');
    shade.addColorStop(0.18, '#63412006');
    shade.addColorStop(1, '#4629141e');
    c.fillStyle = shade;
    c.fillRect(0, 0, 512, 256);
  }).map;
  const shade = print(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, '#1f120e94');
    g.addColorStop(0.5, '#25181147');
    g.addColorStop(1, '#28191000');
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
  });
  shade.transparent = true;
  shade.depthWrite = false;
  function put<M extends T.Object3D>(m: M, x: number, y: number, z: number, a = 0) {
    m.position.set(x, y, z);
    m.rotation.y = a;
    group.add(m);
    return m;
  }
  function box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) {
    const shape = r ? mergeVertices(new RoundedBoxGeometry(w, h, d, 1, r)) : cube;
    const o = put(new T.Mesh(shape, m), x, y, z);
    if (!r) o.scale.set(w, h, d);
    return o;
  }
  function panel(mat: T.Material, x: number, y: number, z: number, w: number, h: number, a = 0) {
    const o = put(new T.Mesh(face, mat), x, y, z, a);
    o.scale.set(w, h, 1);
    return o;
  }
  function shadow(x: number, z: number, w: number, d: number, y = 0.004) {
    panel(shade, x, y, z, w, d).rotation.x = -turn;
  }
  function cyl(mat: T.Material, x: number, y: number, z: number, r: number, h: number) {
    const o = put(new T.Mesh(roll, mat), x, y, z);
    o.scale.set(r, h, r);
    return o;
  }
  function solid(x: number, z: number, w: number, d: number) {
    obstacles.push({ x, z, w, d });
    shadow(x, z, w * 1.43, d * 1.32);
  }
  panel(ceiling(), 3.18, 2.98, 2.43, 4.86, 4.72).rotation.x = turn;
  box(ivory, 3.12, 2.97, 2.43, 0.014, 0.014, 4.71);
  const dome = new T.LatheGeometry(
    [
      [0.137, 0],
      [0.13, 0.015],
      [0.09, 0.062],
      [0.041, 0.086],
      [0.03, 0.114],
      [0, 0.114],
    ].map(([x, y]) => new T.Vector2(x, y)),
    24,
  );
  const porcelain = new T.MeshBasicMaterial({ color: 0xeeeede, side: T.DoubleSide });
  const light = new T.MeshBasicMaterial({ color: 0xfaffff });
  for (const z of [1.28, 3.56]) {
    cyl(ivory, 3.12, 2.963, z, 0.052, 0.03);
    cyl(ivory, 3.12, 2.845, z, 0.006, 0.23);
    put(new T.Mesh(dome, porcelain), 3.12, 2.62, z);
    put(new T.Mesh(new T.SphereGeometry(0.057, 16, 10), light), 3.12, 2.624, z);
  }
  // Wall-mounted vinyl banners. Interactive meshes stay out of the static batch.
  for (const [i, art] of [certificate(), inPerson, virtual].entries()) {
    const z = 1.18 + i * 1.31;
    panel(shade, 5.602, 1.655, z - 0.03, 1.51, 2.54, -turn);
    const image = new T.Mesh(face, art);
    image.position.set(5.558, 1.68, z);
    image.rotation.y = -turn;
    image.scale.set(0.87, 1.837, 1);
    if (i) {
      image.userData.prompt = i === 1 ? 'Cursos presenciales' : 'Cursos virtuales';
      posters.push(image);
    } else {
      group.add(image);
      box(ivory, 5.55, 2.405, z, 0.006, 0.28, 0.76);
      panel(logo, 5.544, 2.405, z, 0.73, 0.237, -turn);
    }
    for (const y of [0.76, 2.6]) cyl(steel, 5.558, y, z, 0.012, 0.919).rotation.x = turn;
  }

  function desk(x: number, z: number, m: T.Material, facing: number) {
    solid(x, z, 0.66, 1.59);
    box(m, x, 0.733, z, 0.66, 0.034, 1.59, 0.005);
    box(m, x - 0.253 * facing, 0.495, z, 0.023, 0.406, 1.495);
    for (const side of [-1, 1]) {
      const edge = z + side * 0.751;
      box(m, x, 0.36, edge, 0.627, 0.713, 0.028);
      shadow(x, edge, 0.963, 0.263);
    }
  }
  function flask(x: number, z: number, m: T.Material) {
    shadow(x, z, 0.19, 0.18, 0.752);
    cyl(m, x, 0.889, z, 0.044, 0.278);
    cyl(steel, x, 0.767, z, 0.045, 0.026);
    cyl(steel, x, 1.018, z, 0.045, 0.025);
    cyl(ink, x, 1.043, z, 0.036, 0.028);
    cyl(m, x, 1.073, z, 0.033, 0.042);
    cyl(steel, x, 1.094, z, 0.032, 0.004);
  }
  function mate(x: number, z: number) {
    shadow(x, z, 0.16, 0.16, 0.752);
    const shape = new T.LatheGeometry(
      [
        [0.026, 0],
        [0.042, 0.018],
        [0.043, 0.038],
        [0.034, 0.058],
        [0.035, 0.074],
        [0.037, 0.082],
      ].map(([x, y]) => new T.Vector2(x, y)),
      16,
    );
    put(new T.Mesh(shape, gourd), x, 0.75, z);
    cyl(steel, x, 0.831, z, 0.039, 0.008);
    cyl(ink, x, 0.835, z, 0.035, 0.003);
    cyl(steel, x, 0.873, z + 0.012, 0.003, 0.106).rotation.x = 0.3;
  }
  function tray(x: number, z: number, mat: T.Material) {
    shadow(x, z, 0.46, 0.56, 0.752);
    box(paper, x, 0.776, z, 0.284, 0.044, 0.315);
    for (const y of [0.754, 0.801]) box(mat, x, y, z, 0.292, 0.005, 0.335, 0.002);
    box(mat, x, 0.777, z - 0.166, 0.292, 0.049, 0.005);
    cyl(steel, x - 0.074, 0.778, z - 0.169, 0.014, 0.003).rotation.x = turn;
    cyl(ink, x - 0.074, 0.778, z - 0.171, 0.01, 0.003).rotation.x = turn;
  }
  function sheet(x: number, z: number, a: number) {
    shadow(x, z, 0.376, 0.46, 0.752);
    const page = box(paper, x, 0.756, z, 0.211, 0.006, 0.293);
    page.rotation.y = a;
    for (let i = 0; i < 8; i++) {
      const offset = i * 0.026 - 0.107;
      box(
        i === 0 ? navy : steel,
        x + Math.sin(a) * offset,
        0.7596,
        z + Math.cos(a) * offset,
        i === 0 ? 0.123 : 0.171,
        0.001,
        i === 0 ? 0.02 : 0.006,
      ).rotation.y = a;
    }
  }

  // Two attention points facing the entrance. Slightly different desk use and seat angles.
  const gourd = enamel(0x80452a);
  const seat = furniture.eamesChair();
  seat.traverse((part) => {
    if (part instanceof T.Mesh && part.material.color?.getHex() === 0xf4f3ed) part.material = ink;
  });
  for (const [i, z] of [1.455, 3.49].entries()) {
    desk(4.086, z, oak, 1);
    put(furniture.notebook(i === 0 ? 2 : 0), 4.135, -0.01, z - 0.067, turn + (i ? 0.14 : -0.085));
    const clerk = put(furniture.waitingChair(), 4.773, 0, z - 0.052, -turn + (i ? 0.07 : -0.23));
    clerk.scale.y = 1.092;
    solid(4.773, z - 0.052, 0.534, 0.544);
    for (const side of [-1, 1]) {
      const x = 3.446 + side * (i ? -0.035 : 0.042),
        cz = z + side * 0.353;
      put(seat.clone(), x, 0, cz, turn + side * 0.134);
      obstacles.push({ x, z: cz, w: 0.479, d: 0.5 });
    }
    sheet(3.927, z + (i ? 0.358 : 0.463), i ? 0.047 : -0.129);
    const holder = z + (i ? 0.607 : -0.602);
    cyl(i ? navy : ink, 4.078, 0.805, holder, 0.04, 0.11);
    cyl(ink, 4.078, 0.861, holder, 0.036, 0.002);
    for (let p = 0; p < 6; p++) {
      const a = p * 2.65;
      const pen = cyl(
        [steel, navy, red, ink][p % 4],
        4.078 + 0.026 * Math.cos(a),
        0.87 + 0.006 * p,
        holder + 0.026 * Math.sin(a),
        0.004,
        0.143,
      );
      pen.rotation.set(0.255 * Math.sin(a), 0, -0.255 * Math.cos(a));
    }
  }
  flask(4.2, 1.904, ivory);
  flask(4.198, 3.943, steel);
  mate(3.922, 3.97);
  tray(4.144, 2.949, ink);
  // Dappled daylight on the desk facing the street, interrupted by the window grille.
  const sunlight = print(256, 512, (c) => {
    const light = c.createLinearGradient(0, 512, 0, 0);
    light.addColorStop(0.06, '#fff2caa0');
    light.addColorStop(0.78, '#fff2ca00');
    c.fillStyle = light;
    c.fillRect(0, 0, 256, 512);
    c.globalCompositeOperation = 'destination-out';
    c.strokeStyle = '#000';
    c.lineWidth = 13;
    c.filter = 'blur(4px)';
    for (let i = -2; i <= 4; i++) {
      c.beginPath();
      c.moveTo(i * 126, 0);
      c.lineTo(i * 126 + 335, 512);
      c.stroke();
    }
  });
  sunlight.transparent = true;
  sunlight.depthWrite = false;
  panel(sunlight, 4.086, 0.751, 3.49, 0.647, 1.576).rotation.x = -turn;
  cyl(ink, 4.018, 0.217, 2.466, 0.134, 0.427);
  cyl(steel, 4.018, 0.425, 2.466, 0.136, 0.018);
  cyl(ink, 4.018, 0.446, 2.466, 0.139, 0.029);
  box(steel, 3.883, 0.032, 2.466, 0.065, 0.015, 0.072);
  solid(4.018, 2.466, 0.276, 0.276);

  // Wall workstation, binders and two steel chairs.
  desk(1.113, 3.417, ivory, -1);
  const classroom = createSchoolFurniture();
  for (const z of [3.025, 3.763]) {
    put(classroom.chair(), 1.775, 0, z, turn + (z > 3.5 ? 0.105 : -0.053));
    obstacles.push({ x: 1.775, z, w: 0.501, d: 0.448 });
  }
  tray(1.187, 2.93, red);
  tray(1.172, 3.306, navy);
  box(ink, 1.112, 0.761, 3.848, 0.209, 0.022, 0.248, 0.009);
  box(ink, 1.159, 0.862, 3.848, 0.038, 0.19, 0.062);
  box(ink, 1.126, 1.003, 3.848, 0.037, 0.314, 0.498, 0.017);
  box(ink, 1.153, 1.001, 3.848, 0.033, 0.163, 0.241, 0.012);
  panel(ink, 1.106, 1.002, 3.848, 0.459, 0.271, -turn);
  for (let i = 0; i < 10; i++) box(steel, 1.172, 0.964, 3.788 + 0.014 * i, 0.003, 0.047, 0.003);
  box(ink, 0.924, 0.758, 3.818, 0.145, 0.016, 0.402);
  box(ink, 0.947, 0.764, 3.524, 0.094, 0.026, 0.054, 0.012);

  // Air conditioner and wall-mounted fan by the entrance.
  panel(shade, 0.754, 2.27, 3.61, 1.77, 0.72, turn);
  panel(shade, 0.754, 2.28, 2.03, 0.77, 0.84, turn);
  panel(shade, 0.754, 0.673, 1.946, 0.693, 1.32, turn);
  box(ivory, 0.773, 1.685, 2.023, 0.025, 1.087, 0.019);
  box(ivory, 0.769, 1.204, 2.032, 0.033, 0.087, 0.063, 0.01);
  box(ivory, 0.871, 2.353, 3.584, 0.233, 0.318, 0.993, 0.042);
  box(ink, 0.968, 2.246, 3.584, 0.048, 0.05, 0.887);
  box(steel, 0.993, 2.247, 3.584, 0.019, 0.012, 0.88);
  box(steel, 0.987, 2.384, 3.584, 0.006, 0.015, 0.122);
  box(navy, 0.988, 2.329, 3.976, 0.007, 0.033, 0.067);
  put(furniture.wallFan(), 0.756, 2.351, 1.991, turn);

  // Dispenser with an inverted, ribbed, rose-coloured water jug.
  solid(0.964, 1.945, 0.367, 0.342);
  box(ivory, 0.953, 0.452, 1.945, 0.34, 0.9, 0.342, 0.016);
  box(steel, 1.122, 0.693, 1.945, 0.014, 0.244, 0.272, 0.006);
  for (const s of [-1, 1]) {
    box(ivory, 1.142, 0.773, 1.945 + 0.068 * s, 0.05, 0.048, 0.044, 0.009);
    box(s === 1 ? red : navy, 1.161, 0.785, 1.945 + 0.068 * s, 0.056, 0.009, 0.025);
  }
  box(ivory, 1.145, 0.565, 1.945, 0.076, 0.018, 0.276, 0.007);
  cyl(steel, 0.958, 0.905, 1.945, 0.117, 0.013);
  const bottle = new T.LatheGeometry(
    [
      [0.06, 0],
      [0.06, 0.034],
      [0.138, 0.078],
      [0.156, 0.113],
      [0.156, 0.328],
      [0.147, 0.36],
      [0.117, 0.371],
      [0, 0.371],
    ].map(([x, y]) => new T.Vector2(x, y)),
    28,
  );
  pink.specular.setHex(0x93687c);
  put(new T.Mesh(bottle, pink), 0.958, 0.91, 1.945);
  for (const y of [1.03, 1.074, 1.21, 1.238]) cyl(pink, 0.958, y, 1.945, 0.161, 0.017);
  panel(shade, 1.132, 0.684, 1.945, 0.284, 0.248, turn);
  const waterLabel = print(256, 100, (c) => {
    c.fillStyle = '#b02977';
    c.fillRect(0, 0, 256, 100);
    c.fillStyle = '#fff';
    c.font = 'bold 54px Arial';
    c.fillText('AGUA', 43, 70);
  });
  panel(waterLabel, 1.118, 1.14, 1.945, 0.16, 0.063, turn);

  // Recess at the side wall with office storage and the freestanding institutional banner.
  box(ivory, 3.748, 2.826, 0.474, 3.722, 0.302, 0.793);
  box(ink, 4.137, 1.098, 0.109, 1.324, 2.197, 0.071);
  const glass = enamel(0x55534f);
  for (const side of [-1, 1])
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 4; j++) {
        box(
          glass,
          4.137 + side * (0.162 + i * 0.291),
          0.703 + j * 0.382,
          0.142,
          0.264,
          0.343,
          0.012,
        );
      }
  solid(2.73, 0.312, 1.44, 0.431);
  box(ivory, 2.73, 0.936, 0.113, 1.442, 1.866, 0.033);
  for (const x of [2.019, 2.387, 3.074, 3.441]) box(ivory, x, 0.944, 0.313, 0.022, 1.865, 0.415);
  for (let i = 0; i <= 5; i++) box(ivory, 2.731, 0.068 + i * 0.359, 0.317, 1.446, 0.022, 0.424);
  for (const x of [2.562, 2.898]) {
    box(ivory, x, 0.429, 0.535, 0.331, 0.716, 0.024);
    box(steel, x + (x < 2.7 ? 0.123 : -0.123), 0.682, 0.558, 0.016, 0.118, 0.02, 0.006);
  }
  const carton = enamel(0xb68f67);
  const files = [navy, paper, ink, carton, red];
  for (const [column, x] of [2.201, 3.259].entries()) {
    for (let i = 0; i < 5; i++) {
      const y = 0.079 + i * 0.359;
      if ((column + i) % 2 === 0) {
        for (let k = 0; k < 4; k++) {
          const fx = x - 0.109 + k * 0.072;
          box(files[(i + k) % files.length], fx, y + 0.144, 0.333, 0.069, 0.288, 0.277);
          box(paper, fx, y + 0.212, 0.473, 0.043, 0.096, 0.002);
          cyl(ink, fx, y + 0.062, 0.474, 0.011, 0.003).rotation.x = turn;
        }
      } else {
        box(carton, x, y + 0.118, 0.314, 0.306, 0.236, 0.334);
        box(carton, x, y + 0.238, 0.314, 0.317, 0.036, 0.347);
        box(paper, x, y + 0.162, 0.485, 0.125, 0.072, 0.003);
      }
    }
  }
  for (let j = 0; j < 3; j++) {
    for (let k = 0; k < 3; k++) {
      const x = 2.568 + j * 0.179;
      const y = 1.156 + k * 0.359;
      if (k === 0 && j !== 1) {
        cyl(j === 0 ? red : navy, x, 0.897, 0.363, 0.059, 0.179);
        cyl(steel, x, 1.0, 0.363, 0.027, 0.037);
      } else {
        box(paper, x, y - 0.312, 0.312, 0.16, 0.078, 0.289);
        box(files[(j + k) % 5], x, y - 0.264, 0.312, 0.173, 0.016, 0.299);
        box(paper, x, y - 0.209, 0.312, 0.16, 0.09, 0.289);
      }
    }
  }
  box(carton, 2.414, 1.992, 0.296, 0.541, 0.247, 0.366);
  box(navy, 2.997, 1.965, 0.312, 0.504, 0.168, 0.329);
  box(ivory, 2.997, 2.035, 0.312, 0.519, 0.022, 0.339);

  box(ivory, 4.079, 0.94, 0.395, 0.935, 1.84, 0.026);
  box(steel, 4.079, 0.036, 0.395, 0.976, 0.064, 0.142);
  for (const y of [0.264, 0.482, 1.465, 1.684])
    for (const x of [3.864, 4.292]) panel(logo, x, y, 0.413, 0.347, 0.112);
  panel(logo, 4.079, 1.093, 0.413, 0.804, 0.261);
  panel(logo, 4.079, 0.779, 0.413, 0.562, 0.182);
  solid(4.079, 0.395, 0.947, 0.144);
  return { group, obstacles, posters };
}
