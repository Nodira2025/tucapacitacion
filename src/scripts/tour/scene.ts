import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { buildInstitute } from './institute';
import { navigate } from './navigation';
import { places, roomAt, startRoom } from './places';

export async function startTour(
  canvas: HTMLCanvasElement,
  locate: (room: number) => void,
  ask: (prompt: string) => void,
  enter: (room: number) => void,
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  const scene = new Scene();
  const camera = new PerspectiveCamera(61, 1, 0.04, 45);
  const { obstacles, posters, interiors, doors } = await buildInstitute(scene);
  // Portrait visitors start looking toward the desk instead of a cropped logo.
  function viewpoint(target: (typeof places)[number]) {
    if (target === places[0] && canvas.clientWidth / canvas.clientHeight < 0.82)
      return { ...target, x: 1.48, z: 4.47, yaw: -0.275, pitch: -0.12 };
    return target;
  }
  const navigation = navigate(canvas, camera, obstacles, places[startRoom], (ray) => {
    const here = roomAt(camera.position.x, camera.position.z);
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
    locate(current);
    // The hall has a sightline through the doors, unlike the other rooms.
    interiors.forEach((group, i) => {
      group.visible = current === startRoom || current === i + 1;
    });
    renderer.render(scene, camera);
    doors.forEach((door, i) => {
      const link = entrances[i];
      point.set(door.x, 1.14, door.z);
      const near = current === startRoom && point.distanceTo(camera.position) < 3.1;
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
      point.y = 0.65;
      point.project(camera);
      btn.hidden =
        current !== 0 ||
        camera.position.z < poster.position.z + 0.38 ||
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
      camera.fov = Math.min(91, Math.max(54, (2 * Math.atan(1.2 / camera.aspect) * 180) / Math.PI));
      camera.updateProjectionMatrix();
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
      renderer.dispose();
    },
  };
}
