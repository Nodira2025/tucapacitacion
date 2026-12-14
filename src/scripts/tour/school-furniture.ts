import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshPhongMaterial,
  QuadraticBezierCurve3,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

type Point = [number, number, number];
const sides = [-1, 1];
const top = 0.76;
const seat = 0.46;

export function createSchoolFurniture() {
  const steel = new MeshPhongMaterial({ color: 0x19191b, specular: 0x65646a, shininess: 55 });
  const vinyl = new MeshPhongMaterial({ color: 0x252427, specular: 0x383739, shininess: 27 });
  const black = new MeshPhongMaterial({ color: 0x202023, specular: 0x272526, shininess: 21 });
  const laminate = new MeshPhongMaterial({ color: 0xf6f5f1, shininess: 30 });
  const edge = new MeshPhongMaterial({ color: 0xb79973 });
  const cube = new BoxGeometry();
  const tube = new CylinderGeometry(1, 1, 1, 8, 1, true);
  const foot = new CylinderGeometry(1, 1, 1, 8);
  const up = new Vector3(0, 1, 0);

  function part(
    g: Group,
    shape: BufferGeometry,
    mat: MeshPhongMaterial,
    x: number,
    y: number,
    z: number,
  ) {
    const m = new Mesh(shape, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  }
  function bar(
    g: Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat = steel,
  ) {
    part(g, cube, mat, x, y, z).scale.set(w, h, d);
  }
  function rod(g: Group, a: Point, b: Point, r: number, cap = false) {
    const delta = new Vector3(...b).sub(new Vector3(...a));
    const m = part(g, cap ? foot : tube, cap ? black : steel, 0, 0, 0);
    m.position.set(...a).addScaledVector(delta, 0.5);
    m.scale.set(r, delta.length(), r);
    m.quaternion.setFromUnitVectors(up, delta.normalize());
  }
  function bend(g: Group, a: Point, b: Point, c: Point, r: number) {
    const path = new QuadraticBezierCurve3(new Vector3(...a), new Vector3(...b), new Vector3(...c));
    part(g, new TubeGeometry(path, 4, r, 6), steel, 0, 0, 0);
  }

  // Square welded frames on the long black benches. White desks have a
  // thinner exposed laminate edge, tubular ends and an open wire book rack.
  function table(width: number, white = false, depth = 0.64) {
    const g = new Group();
    const x = width / 2 - 0.043;
    const z = depth / 2 - 0.046;
    const thickness = white ? 0.006 : 0.025;
    const base = top - (white ? 0.019 : thickness);
    const board = mergeVertices(new RoundedBoxGeometry(width, thickness, depth, 1, 0.003));
    part(g, board, white ? laminate : black, 0, top - thickness / 2, 0);
    if (white) bar(g, 0, base + 0.0065, 0, width - 0.002, 0.013, depth - 0.002, edge);
    for (const s of sides) {
      for (const t of sides) {
        if (white) {
          rod(g, [x * s, 0.012, z * t], [x * s, base - 0.062, z * t], 0.013);
          bend(
            g,
            [x * s, base - 0.062, z * t],
            [x * s, base - 0.013, z * t],
            [x * s, base - 0.013, (z - 0.05) * t],
            0.013,
          );
          rod(g, [x * s, 0, z * t], [x * s, 0.021, z * t], 0.015, true);
        } else {
          bar(g, x * s, base / 2 + 0.004, z * t, 0.03, base - 0.008, 0.03);
          bar(g, x * s, 0.009, z * t, 0.034, 0.018, 0.034, black);
        }
      }
      if (white) {
        rod(g, [x * s, base - 0.013, -z + 0.05], [x * s, base - 0.013, z - 0.05], 0.013);
        rod(g, [x * s, 0.62, -z], [x * s, 0.62, z], 0.008);
        rod(g, [x * s, 0.18, -z], [x * s, 0.18, z], 0.01);
      } else {
        bar(g, x * s, base - 0.016, 0, 0.025, 0.032, z * 2);
        bar(g, x * s, 0.18, 0, 0.024, 0.024, z * 2);
      }
      bar(g, 0, base - 0.015, z * s, 2 * x, 0.03, 0.019);
    }
    if (white) {
      for (let i = -3; i <= 3; i++) {
        const offset = i * z * 0.29;
        rod(g, [-x, 0.628, offset], [x, 0.628, offset], 0.0045);
      }
      rod(g, [0, 0.62, -z], [0, 0.62, z], 0.006);
      rod(g, [-x, 0.18, -z], [x, 0.18, -z], 0.01);
    } else bar(g, 0, 0.18, -z, x * 2, 0.024, 0.024);
    return g;
  }

  // Build a single chair template. Clones share its indexed geometries and
  // materials until the room is batched, including the rounded vinyl pads.
  const model = new Group();
  const cushion = mergeVertices(new RoundedBoxGeometry(0.438, 0.049, 0.4, 1, 0.023));
  part(model, cushion, vinyl, 0, seat - 0.0245, -0.036);
  bar(model, 0, 0.409, -0.036, 0.397, 0.012, 0.364, black);
  for (const s of sides) {
    const x = 0.195 * s;
    for (const t of sides) {
      const z = 0.219 * t;
      rod(model, [0.204 * s, 0.01, z], [x, 0.398, 0.163 * t], 0.012);
      rod(model, [0.204 * s, 0, z], [0.204 * s, 0.02, z], 0.014, true);
    }
    rod(model, [x, 0.399, -0.164], [x, 0.399, 0.126], 0.012);
    bend(model, [x, 0.399, 0.126], [x, 0.399, 0.185], [x, 0.461, 0.185], 0.012);
    rod(model, [x, 0.461, 0.185], [x, 0.762, 0.219], 0.012);
    bend(model, [x, 0.762, 0.219], [x, 0.815, 0.225], [s * 0.14, 0.815, 0.225], 0.012);
    rod(model, [-0.195, 0.397, 0.143 * s], [0.195, 0.397, 0.143 * s], 0.01);
  }
  rod(model, [-0.14, 0.815, 0.225], [0.14, 0.815, 0.225], 0.012);
  for (const y of [0.557, 0.625, 0.74]) {
    const z = 0.185 + (y - 0.461) * 0.113;
    bend(model, [-0.195, y, z], [0, y, z + 0.043], [0.195, y, z], 0.008);
  }
  const back = mergeVertices(new RoundedBoxGeometry(0.36, 0.105, 0.035, 1, 0.017));
  part(model, back, vinyl, 0, 0.744, 0.202).rotation.x = 0.113;

  const chair = () => model.clone();
  return { table, chair };
}
