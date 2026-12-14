import { PCFShadowMap, PointLight, SpotLight, type Scene, type WebGLRenderer } from 'three';
import { contactShading } from './contact';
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
  // Diffuse light bounced off the walls behind the tubes. One shared light
  // follows the occupied room without introducing a second shadow pass.
  const bounce = new PointLight(0xfff8ee, 0, 3.9, 1.25);
  scene.add(bounce);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.camera.near = 0.25;
  spot.shadow.normalBias = 0.008;
  spot.shadow.bias = -0.00025;
  spot.shadow.radius = 3.6;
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
  const contact = contactShading(renderer);
  let previous = -1;
  return {
    render: contact.render,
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
      const room = rooms[current - 1];
      hemi.intensity = room ? 1.48 : bath ? 1.74 : reception ? 1.66 : 2.12;
      sun.intensity = room ? 0.39 : bath ? 0.27 : reception ? 2.58 : 2.8;
      fill.intensity = room ? 0.46 : 0.55;
      sun.castShadow = hallway || reception;
      spot.castShadow = !hallway;
      spot.intensity = room ? 4.55 : bath ? 2.64 : reception ? 2.92 : 0;
      bounce.intensity = 0;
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
        const workshop = room.kind === 'workshop';
        if (workshop) {
          bounce.position.set(hall + 4.39, 2.54, z + 0.39);
          bounce.intensity = 0.87;
        } else if (room.kind === 'standard') {
          bounce.position.set(hall + 1.98, 2.46, z + 1.94);
          bounce.intensity = 0.67;
        }
        spot.position.set(hall + (workshop ? 2.18 : 3.18), 2.708, z - (workshop ? 0.81 : 0.15));
        spot.target.position.set(hall + 2.5, 0, z);
      }
      renderer.shadowMap.needsUpdate = true;
    },
    dispose() {
      contact.dispose();
      sun.shadow.dispose();
      bounce.dispose();
      spot.dispose();
    },
  };
}
