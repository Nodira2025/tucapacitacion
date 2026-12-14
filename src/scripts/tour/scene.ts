import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { buildInstitute } from './institute';
import { navigate } from './navigation';
import { places, roomAt } from './places';

export async function startTour(
  canvas: HTMLCanvasElement,
  locate: (room: number) => void,
  ask: (prompt: string) => void,
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  const scene = new Scene();
  const camera = new PerspectiveCamera(61, 1, 0.04, 45);
  const { obstacles, posters, interiors } = await buildInstitute(scene);
  // Portrait visitors start looking toward the desk instead of a cropped logo.
  function viewpoint(target: (typeof places)[number]) {
    if (target === places[0] && canvas.clientWidth / canvas.clientHeight < 0.82)
      return { ...target, x: 0.79, z: 4.47, yaw: -0.275, pitch: -0.12 };
    return target;
  }
  const navigation = navigate(canvas, camera, obstacles, viewpoint(places[0]), (ray) => {
    if (camera.position.z <= 0) return false;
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
  const point = new Vector3();
  function render() {
    const current = roomAt(camera.position.x, camera.position.z);
    locate(current);
    // A solid partition separates the classroom interiors. Only the hallway
    // needs all four once the visitor has left reception.
    interiors.forEach((group, i) => {
      group.visible = current === 6 || (current === 0 && i === 0) || current === i + 1;
    });
    renderer.render(scene, camera);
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
      camera.fov = Math.min(
        91,
        Math.max(54, (2 * Math.atan(1.2 / camera.aspect) * 180) / Math.PI),
      );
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
      renderer.dispose();
    },
  };
}
