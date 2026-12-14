import { MathUtils, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { buildInstitute } from './institute';
import { tourLighting } from './lighting';
import { navigate } from './navigation';
import {
  hall,
  places,
  roomAt,
  startRoom,
  landingStop,
  steps,
  receptionDepth,
  bathroomBack,
} from './places';

export async function startTour(
  canvas: HTMLCanvasElement,
  locate: (room: number) => void,
  ask: (prompt: string) => void,
  enter: (room: number) => void,
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  const scene = new Scene();
  const camera = new PerspectiveCamera(61, 1, 0.04, 45);
  const world = await buildInstitute(scene);
  const { obstacles, posters, doors } = world;
  const lighting = tourLighting(scene, renderer, world);
  // In portrait, look a little further into the room so the teaching wall,
  // posters and mirror are in view even before the visitor starts dragging.
  function viewpoint(target: (typeof places)[number]) {
    if (canvas.clientWidth / canvas.clientHeight >= 0.82) return target;
    if (target === places[0]) return { ...target, yaw: -2.01, pitch: -0.132 };
    if (target === places[5])
      return {
        ...target,
        x: hall + 0.1,
        z: bathroomBack - 1.225,
        yaw: -Math.PI / 2 - 0.235,
        pitch: -0.35,
      };
    if (target === places[1])
      return { ...target, z: target.z - 0.29, yaw: -Math.PI / 2 - 0.224, pitch: -0.158 };
    if (target === places[2] || target === places[3]) return { ...target, pitch: -0.156 };
    if (target === places[4]) return { ...target, yaw: -Math.PI / 2 - 0.49, pitch: -0.182 };
    return target;
  }
  const navigation = navigate(canvas, camera, obstacles, places[startRoom], (ray) => {
    const here = roomAt(camera.position.x, camera.position.z);
    if (camera.position.z > receptionDepth && ray.ray.direction.z < 0) {
      const { origin, direction } = ray.ray;
      const t = (receptionDepth - origin.z) / direction.z;
      const x = origin.x + t * direction.x,
        y = origin.y + t * direction.y;
      if (x > -0.51 && x < 0.27 && y > -0.56 && y < 1.65) {
        enter(landingStop);
        return true;
      }
    }
    // Tapping the open space of a doorway takes the same collision-checked route as the map.
    if (here === startRoom && ray.ray.direction.x > 0) {
      const { origin, direction } = ray.ray;
      const which = doors.findIndex((door) => {
        const t = (door.x - origin.x) / direction.x;
        const y = origin.y + t * direction.y;
        return (
          t > 0 &&
          t < 3.4 &&
          y >= 0 &&
          y < 2.22 &&
          Math.abs(origin.z + t * direction.z - door.z) < door.width / 2
        );
      });
      if (which >= 0) {
        enter(which);
        return true;
      }
    }
    if (here !== 0) return false;
    const hit = ray.intersectObjects(posters, false)[0];
    if (!hit) return false;
    ask(hit.object.userData.prompt);
    return true;
  });
  const buttons = posters.map((poster) => {
    const btn = document.createElement('button');
    btn.className = 'hotspot';
    btn.textContent = '+';
    btn.title = poster.userData.prompt;
    btn.setAttribute('aria-label', poster.userData.prompt);
    btn.onclick = () => ask(poster.userData.prompt);
    canvas.parentElement!.append(btn);
    return btn;
  });
  const entrances = doors.map((_, i) => {
    const link = document.createElement('button');
    link.className = 'hotspot door-link';
    link.title = 'Entrar · ' + places[i].name;
    link.setAttribute('aria-label', link.title);
    link.textContent = '↗';
    link.onclick = () => enter(i);
    canvas.parentElement!.append(link);
    return link;
  });
  const point = new Vector3();
  function render() {
    const current = roomAt(camera.position.x, camera.position.z);
    locate(current === startRoom && camera.position.z <= steps[0] ? landingStop : current);
    lighting.visit(current, camera.position);
    const opening =
      current === startRoom
        ? doors.findIndex((door) => Math.abs(camera.position.z - door.z) < door.width / 2)
        : current;
    const inside =
      opening < 0 ? 0 : MathUtils.smoothstep(camera.position.x, hall - 0.29, hall + 0.08);
    const base = 67;
    const fov = Math.min(
      91 + 5 * inside,
      Math.max(
        base + ((opening === 5 ? 74 : 68) - base) * inside,
        (2 * Math.atan(1.2 / camera.aspect) * 180) / Math.PI,
      ),
    );
    if (camera.fov !== fov || resized) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    renderer.render(scene, camera);
    doors.forEach((door, i) => {
      const link = entrances[i];
      const gate = i === 0 && camera.position.z > receptionDepth - 0.82;
      if (gate) point.set(-0.1, 0.64, Math.min(receptionDepth - 0.58, camera.position.z - 2.2));
      else point.set(door.x, 1.14, door.z);
      const near = current === startRoom && (gate || point.distanceTo(camera.position) < 3.3);
      point.project(camera);
      link.hidden =
        !near || Math.abs(point.z) > 1 || Math.abs(point.x) > 0.88 || Math.abs(point.y) > 0.7;
      if (!link.hidden) {
        link.style.left = 50 * (1 + point.x) + '%';
        link.style.top = 50 * (1 - point.y) + '%';
      }
    });
    posters.forEach((poster, i) => {
      const btn = buttons[i];
      point.copy(poster.position);
      point.y = 1.26;
      point.project(camera);
      btn.hidden =
        current !== 0 ||
        camera.position.x > poster.position.x - 0.25 ||
        Math.abs(point.z) > 1 ||
        Math.abs(point.x) > 0.91 ||
        Math.abs(point.y) > 0.72;
      if (!btn.hidden) {
        btn.style.left = 50 * (1 + point.x) + '%';
        btn.style.top = 50 * (1 - point.y) + '%';
      }
    });
  }
  let resized = true,
    active = true;
  const observer = new ResizeObserver(() => {
    resized = true;
  });
  observer.observe(canvas);
  let previous = performance.now();
  function frame(now: number) {
    if (!active) return;
    const dt = Math.min((now - previous) / 1000, 0.16);
    previous = now;
    if (resized) {
      camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    }
    if (navigation.update(dt) || resized) render();
    resized = false;
    requestAnimationFrame(frame);
  }
  frame(previous);
  return {
    ...navigation,
    go(target: (typeof places)[number]) {
      navigation.go(viewpoint(target));
    },
    dispose() {
      active = false;
      navigation.stop();
      observer.disconnect();
      buttons.forEach((btn) => btn.remove());
      entrances.forEach((btn) => btn.remove());
      lighting.dispose();
      renderer.dispose();
    },
  };
}
