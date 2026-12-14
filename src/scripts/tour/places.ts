// Illustrative dimensions in meters. The entrance faces down the hall (-Z).
// The entrance of every room, including the restroom, is on the right (+X).
export const hall = 0.68;
export const depth = 5;
export const center = hall + depth / 2;
export const receptionDepth = 4.86;
export const entranceZ = receptionDepth + 0.62;
export const startRoom = 6;
export const rooms = [
  { kind: 'class', title: 'Clases teóricas' },
  { kind: 'computer', title: 'Informática' },
  { kind: 'workshop', title: 'Taller técnico' },
  { kind: 'salon', title: 'Barbería y peluquería' },
] as const;
export const bathroomBack = -rooms.length * depth;
export const corridorEnd = bathroomBack - 2.45;
export const places = [
  { name: 'Secretaría', title: '', x: 1.86, z: 4.42, yaw: -0.24, pitch: -0.105 },
  ...rooms.map(({ title }, index) => ({
    name: 'Aula ' + (index + 1),
    title,
    x: center,
    z: -depth * index - 0.5,
    yaw: 0,
    pitch: -0.16,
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
