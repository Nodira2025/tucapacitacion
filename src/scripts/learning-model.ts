import {
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Point = [number, number, number];

function add<T extends Object3D>(parent: Object3D, child: T, x = 0, y = 0, z = 0) {
  parent.add(child);
  child.position.set(x, y, z);
  return child;
}
function mesh(parent: Object3D, shape: BufferGeometry, material: Material, x = 0, y = 0, z = 0) {
  return add(parent, new Mesh(shape, material), x, y, z);
}
function finish(color: string, roughness = 0.42, metalness = 0.08) {
  return new MeshStandardMaterial({ color, roughness, metalness });
}
function texture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function tube(points: Point[], radius: number, segments = 24) {
  return new TubeGeometry(
    new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
    segments,
    radius,
    8,
  );
}

// A curved crown with a lower point at the forehead and a narrow rolled hem.
function crown() {
  const geometry = new CylinderGeometry(1.21, 1.09, 1, 96, 16, true);
  const position = geometry.getAttribute('position');
  const colors: number[] = [];
  const ink = new Color('#031440'),
    cobalt = new Color('#1a50db');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const down = 0.5 - y;
    const depth = 0.8 + 0.28 * Math.pow(Math.abs(z) / 1.09, 5);
    const bulge = 1 + 0.036 * Math.sin(down * Math.PI);
    position.setXYZ(i, x * bulge, -0.04 - down * depth, z * bulge);
    const light = 0.09 + 0.83 * Math.pow(down, 1.4);
    colors.push(...ink.clone().lerp(cobalt, light).toArray());
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function makeCap(parent: Group, brass: Material) {
  const cap = add(parent, new Group(), -0.04, 1.23, 0);
  cap.rotation.set(0.11, 0.03, 0.135, 'ZXY');
  const board = add(cap, new Group());
  board.rotation.y = 0.67;
  const top = finish('#ffffff', 0.54);
  top.map = texture(768, 768, (c) => {
    const g = c.createLinearGradient(0, 0, 660, 768);
    g.addColorStop(0, '#5789ff');
    g.addColorStop(0.42, '#183fbe');
    g.addColorStop(1, '#071863');
    c.fillStyle = g;
    c.fillRect(0, 0, 768, 768);
    c.strokeStyle = '#133895';
    c.lineWidth = 3;
    c.strokeRect(19, 19, 730, 730);
    c.strokeStyle = '#9bc8ffab';
    c.lineWidth = 1.7;
    c.setLineDash([6, 4]);
    c.strokeRect(21, 21, 726, 726);
    // The cord is fixed to the board. Bake its soft shadow into the velvet.
    c.translate(384, 384);
    c.rotate(0.67);
    c.filter = 'blur(7px)';
    c.setLineDash([]);
    c.strokeStyle = '#000936a8';
    c.lineWidth = 19;
    c.beginPath();
    c.moveTo(0, 5);
    c.bezierCurveTo(170, 9, 260, 121, 456, 153);
    c.stroke();
    c.fillStyle = '#000936ab';
    c.beginPath();
    c.arc(6, 8, 40, 0, Math.PI * 2);
    c.fill();
  });
  mesh(
    board,
    new RoundedBoxGeometry(3.44, 0.16, 3.44, 4, 0.07),
    finish('#09287d', 0.34),
    0,
    -0.025,
  );
  mesh(board, new RoundedBoxGeometry(3.45, 0.105, 3.45, 4, 0.05), top, 0, 0.058);
  const band = finish('#ffffff', 0.55);
  band.vertexColors = true;
  band.side = DoubleSide;
  mesh(cap, crown(), band);
  const hem = new TorusGeometry(1.09, 0.035, 8, 96);
  hem.rotateX(Math.PI / 2);
  const pos = hem.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, pos.getY(i) - 0.84 - 0.28 * Math.pow(Math.abs(pos.getZ(i)) / 1.09, 5));
  }
  mesh(cap, hem, finish('#103fbc'));

  // Embroidered three-arrow emblem from the institute's mark.
  const logo = texture(256, 256, (c) => {
    c.translate(26, 4);
    c.scale(1.27, 1.27);
    c.lineWidth = 16;
    c.strokeStyle = '#ffffff';
    c.stroke(new Path2D('M14 96L53 57 81 85 141 25M97 25H141V69'));
    c.stroke(new Path2D('M14 139L53 100 81 128 119 90M14 178L53 139 81 167 100 148'));
  });
  const patch = new CylinderGeometry(1.215, 1.157, 0.51, 20, 1, true, -0.35, 0.45);
  mesh(
    cap,
    patch,
    new MeshBasicMaterial({ map: logo, transparent: true, depthWrite: false }),
    0,
    -0.715,
  );

  const silk = finish('#ffac18', 0.34, 0.28);
  const cord: Point[] = [
    [0, 0.15, 0],
    [0.45, 0.153, 0.03],
    [1.08, 0.15, 0.26],
    [1.57, 0.15, 0.52],
    [1.91, 0.15, 0.66],
    [2.01, 0.1, 0.69],
    [2.04, -0.21, 0.72],
    [2.13, -0.51, 0.77],
  ];
  mesh(cap, tube(cord, 0.043, 46), silk);
  mesh(
    cap,
    tube(
      cord.map(([x, y, z]) => [x, y + 0.01, z + 0.044]),
      0.016,
      46,
    ),
    brass,
  );
  mesh(cap, new CylinderGeometry(0.15, 0.18, 0.066, 48), brass, 0, 0.16);
  mesh(cap, new SphereGeometry(0.15, 32, 16), brass, 0, 0.192).scale.y = 0.4;
  const tassel = add(cap, new Group(), 2.13, -0.49, 0.77);
  mesh(tassel, new SphereGeometry(0.112, 24, 16), silk, 0, -0.055).scale.y = 1.15;
  mesh(tassel, new CylinderGeometry(0.091, 0.105, 0.18, 32), brass, 0, -0.21);
  const bands = [-0.13, -0.26, -0.29].map((y) =>
    new TorusGeometry(0.102, 0.013, 8, 24).rotateX(Math.PI / 2).translate(0, y, 0),
  );
  mesh(tassel, mergeGeometries(bands), brass);
  const threads = Array.from({ length: 30 }, (_, i) => {
    const a = (i * Math.PI * 2) / 30,
      x = Math.sin(a),
      z = Math.cos(a);
    return tube(
      [
        [x * 0.07, -0.27, z * 0.07],
        [x * 0.105, -0.47, z * 0.105],
        [x * 0.125 + 0.03, -0.7, z * 0.128],
        [x * 0.16 + 0.09, -1.01 + 0.04 * Math.cos(i * 23), z * 0.16],
      ],
      0.021,
      10,
    );
  });
  mesh(tassel, mergeGeometries(threads), silk);
  mesh(tassel, new CylinderGeometry(0.09, 0.14, 0.7, 20), silk, 0.03, -0.62).rotation.z = 0.09;
  return { cap, tassel };
}

function makeBook(
  parent: Group,
  material: Material,
  paper: Material,
  foil: Material,
  width: number,
  height: number,
  bookmark = false,
) {
  const book = add(parent, new Group());
  const depth = width * 0.7;
  const covers = [1, -1].map((i) =>
    new RoundedBoxGeometry(width, 0.082, depth, 3, 0.04).translate(0, i * height * 0.5, 0),
  );
  covers.push(
    new RoundedBoxGeometry(0.19, height + 0.077, depth, 3, 0.08).translate(
      -width * 0.5 + 0.09,
      0,
      0,
    ),
  );
  mesh(book, mergeGeometries(covers), material);
  mesh(
    book,
    new RoundedBoxGeometry(width - 0.21, height - 0.067, depth - 0.145, 2, 0.038),
    paper,
    0.025,
  );
  const stripes = [-0.38, -0.35, 0.35, 0.38].map((k) =>
    new RoundedBoxGeometry(0.21, height + 0.081, 0.026, 2, 0.012).translate(
      -width * 0.5 + 0.087,
      0,
      k * depth,
    ),
  );
  mesh(book, mergeGeometries(stripes), foil);
  if (!bookmark) return book;
  // A gold ribbon folded over the page block with a fishtail cut.
  const ribbon = new PlaneGeometry(0.255, 1, 2, 6);
  const pos = ribbon.getAttribute('position');
  const fold = [
    [0, -0.16],
    [0.03, -0.02],
    [0.026, 0.055],
    [-0.02, 0.094],
    [-0.18, 0.107],
    [-0.34, 0.13],
    [-0.49, 0.14],
  ];
  for (let i = 0; i < pos.count; i++) {
    const [y, z] = fold[Math.floor(i / 3)];
    pos.setXYZ(i, pos.getX(i), y + (i === 19 ? 0.1 : 0), z);
  }
  ribbon.computeVertexNormals();
  mesh(book, ribbon, foil, width * 0.21, 0, depth / 2);
  return book;
}

export function createModel() {
  const root = new Group();
  const foil = finish('#ffc258', 0.32, 0.38);
  const scarlet = new MeshLambertMaterial({ color: '#d61129' });
  scarlet.map = texture(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 420, 512);
    g.addColorStop(0, '#f8eaec');
    g.addColorStop(0.5, '#e9dbda');
    g.addColorStop(1, '#fff');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    c.strokeStyle = '#ffadb3';
    c.lineWidth = 3;
    c.strokeRect(18, 18, 476, 476);
    c.strokeStyle = '#be9289';
    c.strokeRect(23, 23, 466, 466);
  });
  const blue = finish('#0f33ae', 0.72, 0.17);
  const paper = finish('#ffffff', 0.76, 0);
  paper.map = texture(256, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#a99d99');
    g.addColorStop(0.21, '#fff6e2');
    g.addColorStop(0.83, '#ffefdb');
    g.addColorStop(1, '#bea99b');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#a2775838';
    for (let i = 0; i < 128; i += 5) c.fillRect(0, i, 256, 1.5);
    const edge = c.createLinearGradient(0, 0, 256, 0);
    edge.addColorStop(0, '#73220999');
    edge.addColorStop(0.06, '#63220922');
    edge.addColorStop(0.25, '#65220900');
    edge.addColorStop(0.9, '#31204200');
    edge.addColorStop(1, '#2b21571c');
    c.fillStyle = edge;
    c.fillRect(0, 0, 256, 128);
  });
  const { cap, tassel } = makeCap(root, foil);
  const lower = makeBook(root, blue, paper, foil, 3.52, 0.51, true);
  lower.position.set(-0.1, -1.57, 0);
  lower.rotation.set(0.055, -0.44, -0.07, 'ZXY');
  const upper = makeBook(root, scarlet, paper, foil, 3.28, 0.43);
  upper.position.set(0.01, -0.87, 0.04);
  upper.rotation.set(0.04, 0.41, -0.08, 'ZXY');

  // Soft contact shadows only on the two book covers, without a real-time shadow map.
  const shade = new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: texture(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
      g.addColorStop(0, 'rgba(33,0,40,.67)');
      g.addColorStop(0.55, 'rgba(22,0,40,.35)');
      g.addColorStop(1, 'rgba(18,2,23,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
  });
  for (const book of [upper, lower]) {
    mesh(
      book,
      new PlaneGeometry(3.19, 2.25),
      shade,
      0,
      book === upper ? 0.26 : 0.301,
      0,
    ).rotation.x = -Math.PI / 2;
  }

  const ring = mesh(
    root,
    new TorusGeometry(0.208, 0.079, 16, 48),
    finish('#387bff', 0.28),
    -2.74,
    1.88,
    0.7,
  );
  ring.rotation.set(-0.4, 0.72, 0.15);
  const ball = new SphereGeometry(1, 28, 18);
  const accents = [
    mesh(root, ball, finish('#fc1231', 0.29), 2.46, -1.14, -0.2),
    mesh(root, ball, foil, 2.44, 2.06, -0.4),
    mesh(root, ball, foil, -2.59, -0.72, 0.2),
    mesh(root, ball, foil, 2.13, -2.15, 0),
  ];
  accents.forEach((item, i) => item.scale.setScalar([0.18, 0.11, 0.093, 0.078][i]));

  function pose(time: number, x: number, y: number, scroll: number) {
    root.rotation.y = x * 0.27 + Math.sin(time * 0.63) * 0.064;
    root.rotation.x = y * 0.16 - scroll * 0.14;
    root.position.y = scroll * 0.37;
    cap.position.y = 1.23 + Math.sin(time * 1.42) * 0.103;
    cap.rotation.z = 0.135 + Math.sin(time * 0.93) * 0.052 - x * 0.075;
    tassel.rotation.z = -cap.rotation.z + 0.18 + Math.sin(time * 1.84) * 0.12 + x * 0.14;
    lower.position.y = -1.57 + Math.sin(time * 1.42 - 0.82) * 0.045;
    upper.position.y = -0.87 + Math.sin(time * 1.42 - 0.43) * 0.058;
    upper.rotation.y = 0.41 + Math.sin(time * 0.94) * 0.082 + x * 0.085;
    ring.rotation.y = 0.69 + Math.sin(time * 1.05) * 0.46;
    ring.position.y = 1.88 + Math.sin(time * 1.62) * 0.13;
    accents.forEach((item, i) => {
      item.position.y = [-1.14, 2.06, -0.72, -2.15][i] + 0.14 * Math.sin(time * 1.27 + i * 3);
    });
  }
  return { root, pose };
}
