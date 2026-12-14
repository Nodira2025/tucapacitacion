export const places = [
  { name: 'Secretaría', x: 0, z: 5.88, yaw: 0, pitch: -0.088 },
  { name: 'Aula 1', x: -4.3, z: -0.77, yaw: 0, pitch: -0.1 },
  { name: 'Aula 2', x: 4.3, z: -0.77, yaw: 0, pitch: -0.1 },
  { name: 'Aula 3', x: -4.3, z: -7.77, yaw: 0, pitch: -0.1 },
  { name: 'Aula 4', x: 4.3, z: -7.77, yaw: 0, pitch: -0.1 },
  { name: 'Baño', x: 0, z: -14.43, yaw: 0, pitch: -0.19 },
  { name: 'Pasillo', x: 0, z: -0.5, yaw: 0, pitch: -0.03 },
];
export function roomAt(x: number, z: number) {
  if (z >= 0) return 0;
  if (z < -14) return 5;
  if (Math.abs(x) < 1.25) return 6;
  return (z < -7 ? 3 : 1) + (x > 0 ? 1 : 0);
}
