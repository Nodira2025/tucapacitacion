import { PCFShadowMap, PlaneGeometry, SpotLight, type Scene, type WebGLRenderer } from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { buildInstitute } from './institute';
import { hall, rooms, roomZ, startRoom, bathroomBack } from './places';

export function tourLighting(
  scene: Scene,
  renderer: WebGLRenderer,
  world: Awaited<ReturnType<typeof buildInstitute>>,
) {
  const { hemi, sun, fill, interiors, doors } = world;
  // Only the occupied space needs a shadow pass. The lights and furniture
  // are fixed, so a camera move never requires another shadow map.
  const spot = new SpotLight(0xfff9e9, 0, 6.8, 1.21, 0.29, 1.12);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.camera.near = 0.25;
  spot.shadow.normalBias = 0.008;
  spot.shadow.bias = -0.00025;
  spot.shadow.radius = 2.3;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  sun.position.set(-2.9, 7.2, 9.5);
  sun.target.position.set(0.1, 1.2, 5.5);
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.3, far: 22 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.003;
  sun.shadow.bias = -0.00028;
  sun.shadow.radius = 2.5;
  scene.add(spot, spot.target, sun.target);
  const salon = rooms.findIndex((r) => r.kind === 'salon');
  // An ordinary silver backing stays in place on GPUs without a float target.
  const mirror = renderer.extensions.has('EXT_color_buffer_float')
    ? new Reflector(new PlaneGeometry(2.265, 1.085), {
        color: 0xb4b7b6,
        textureWidth: 640,
        textureHeight: 448,
        multisample: 0,
        clipBias: 0.001,
      })
    : null;
  if (mirror) {
    mirror.position.set(hall + 2.15, 1.587, roomZ(salon) + 2.398);
    mirror.rotation.y = Math.PI;
    scene.add(mirror);
  }
  let previous = -1;
  return {
    visit(current: number, eye?: { x: number; z: number }) {
      // The wall is 14 cm deep. From an oblique angle its jambs completely
      // hide a distant interior, even if it is inside the camera frustum.
      interiors.forEach((room, i) => {
        const door = doors[i + 1];
        room.visible =
          current === i + 1 ||
          (current === startRoom &&
            (!eye ||
              Math.abs(eye.z - door.z) <
                (door.width + 0.06) * (1 + Math.max(0, hall - eye.x) / 0.14)));
      });
      const hallway = current === startRoom;
      const reception = current === 0;
      const bath = current === 5;
      const z = eye?.z ?? 0;
      world.street.visible = world.entry.visible = reception || hallway;
      world.office.visible = reception || (hallway && Math.abs(z - doors[0].z) < 11);
      world.restroom.visible = bath || (hallway && Math.abs(z - doors[5].z) < 9);
      if (previous === current) return;
      previous = current;
      if (mirror) mirror.visible = current === salon + 1;
      const room = rooms[current - 1];
      hemi.intensity = room ? 1.99 : bath ? 1.96 : reception ? 1.86 : 2.12;
      sun.intensity = room ? 0.71 : bath ? 0.46 : reception ? 2.4 : 2.8;
      fill.intensity = room ? 0.68 : 0.55;
      sun.castShadow = hallway || reception;
      spot.castShadow = !hallway;
      spot.intensity = room ? 3.85 : bath ? 2.55 : reception ? 2.65 : 0;
      if (bath) {
        spot.color.setHex(0xf9ffff);
        spot.position.set(hall + 1.32, 2.34, bathroomBack - 2.075);
        spot.target.position.set(hall + 1.8, 0.52, bathroomBack - 1.175);
      } else if (reception) {
        spot.color.setHex(0xfffdfa);
        spot.position.set(3.12, 2.54, 3.56);
        spot.target.position.set(3.12, 0, 2.37);
      } else if (room) {
        spot.color.setHex(room.ceiling === 'sand' || room.ceiling === 'wood' ? 0xfff7e3 : 0xf4f7ff);
        const z = roomZ(current - 1);
        spot.position.set(hall + (room.kind === 'salon' ? 2.24 : 3.18), 2.708, z - 0.15);
        spot.target.position.set(hall + 2.5, 0, z);
      }
      renderer.shadowMap.needsUpdate = true;
    },
    dispose() {
      sun.shadow.dispose();
      spot.dispose();
      mirror?.dispose();
      mirror?.geometry.dispose();
    },
  };
}
