// Illustrative dimensions in meters. The entrance faces down the hall (-Z).
// The entrance of every room, including the restroom, is on the right (+X).
export const hall = 0.68;
export const depth = 5;
export const center = hall + depth / 2;
export const receptionDepth = 4.86;
export const entranceZ = receptionDepth + 0.62;
export const startRoom = 6;
// Positions in the door wall, measured from its centre towards the entrance.
export const rooms = [
  { kind: 'class', title: 'Clases teóricas', door: 0, ceiling: 'white', turn: -0.014 },
  { kind: 'computer', title: 'Informática', door: 0.17, ceiling: 'sand', turn: 0.03 },
  { kind: 'workshop', title: 'Taller técnico', door: 1.26, ceiling: 'wood', turn: 0.37 },
  { kind: 'salon', title: 'Barbería y peluquería', door: 0.02, ceiling: 'annex', turn: -0.16 },
] as const;
export type Classroom = (typeof rooms)[number];
export const roomZ = (i: number) => -(i + 0.5) * depth;
export const bathroomBack = -rooms.length * depth;
export const corridorEnd = bathroomBack - 2.45;
export const places = [
  { name: 'Secretaría', title: '', x: 1.86, z: 4.42, yaw: -0.24, pitch: -0.105 },
  ...rooms.map(({ title, door, turn, kind }, index) => ({
    name: 'Aula ' + (index + 1),
    title,
    x: hall + (kind === 'class' ? 0.085 : 0.44),
    z: roomZ(index) + door,
    yaw: -Math.PI / 2 + turn,
    pitch: -0.085,
  })),
  { name: 'Baño', title: '', x: hall + 1.25, z: bathroomBack - 0.43, yaw: 0, pitch: -0.19 },
  { name: 'Pasillo', title: '', x: 0, z: entranceZ, yaw: -0.045, pitch: -0.055 },
];

export function roomAt(x: number, z: number) {
  if (x < hall) return startRoom;
  if (z >= 0) return 0;
  if (z <= bathroomBack) return 5;
  return 1 + Math.floor(-z / depth);
}
