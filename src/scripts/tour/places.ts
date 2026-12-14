// Illustrative dimensions in meters. The entrance faces down the hall (-Z).
// The entrance of every room, including the restroom, is on the right (+X).
export const hall = 0.68;
export const depth = 5;
export const center = hall + depth / 2;
export const receptionDepth = 4.86;
export const entranceZ = receptionDepth + 3.97;
// Z increases towards the street. Use the same survey for rendering,
// ground picking and the (smoothed) height of the visitor's eyes.
export const threshold = receptionDepth + 0.67;
export const steps = [1.7, 2.005, 2.31, 2.615, threshold];
export const levels = [0, -0.145, -0.29, -0.435, -0.58, -0.745];
export function groundAt(z: number) {
  for (const [i, edge] of steps.entries()) {
    if (z > edge + 0.15) continue;
    const t = Math.max(0, (z - edge + 0.15) / 0.3);
    return levels[i] + (levels[i + 1] - levels[i]) * t * t * (3 - 2 * t);
  }
  return levels[steps.length];
}
export const startRoom = 6;
// Positions in the door wall, measured from its centre towards the entrance.
export const rooms = [
  { kind: 'class', title: 'Clases teóricas', door: 0, ceiling: 'white', turn: -0.014 },
  { kind: 'computer', title: 'Informática', door: 0.17, ceiling: 'sand', turn: 0.03 },
  { kind: 'workshop', title: 'Taller técnico', door: 1.26, ceiling: 'wood', turn: 0.305 },
  { kind: 'standard', title: 'Aula estándar', door: 0.02, ceiling: 'annex', turn: -0.032 },
] as const;
export type Classroom = (typeof rooms)[number];
export const roomZ = (i: number) => -(i + 0.5) * depth;
export const bathroomBack = -rooms.length * depth;
export const corridorEnd = bathroomBack - 2.45;
export const places = [
  { name: 'Secretaría', title: '', x: 1.45, z: 1.24, yaw: -1.95, pitch: -0.168 },
  ...rooms.map(({ title, door, turn, kind }, index) => ({
    name: 'Aula ' + (index + 1),
    title,
    x: hall + (kind === 'class' || kind === 'standard' ? 0.085 : 0.44),
    z: roomZ(index) + door,
    yaw: -Math.PI / 2 + turn,
    pitch: -0.085,
  })),
  {
    name: 'Baño',
    title: '',
    x: hall + 0.154,
    z: bathroomBack - 1.31,
    yaw: -Math.PI / 2 - 0.179,
    pitch: -0.27,
  },
  { name: 'Pasillo', title: 'Entrada', x: -0.075, z: entranceZ, yaw: 0, pitch: 0.106 },
];

// Two stops on the same walkable corridor, one at each end of the stairs.
export const landingStop = places.length;
export const stops = [
  ...places,
  { name: 'Pasillo', title: '', x: 0, z: 1.3, yaw: 0, pitch: -0.135 },
];

export function roomAt(x: number, z: number) {
  if (x < hall) return startRoom;
  if (z >= 0) return 0;
  if (z <= bathroomBack) return 5;
  return 1 + Math.floor(-z / depth);
}
