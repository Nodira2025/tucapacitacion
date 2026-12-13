import { DirectionalLight, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { createModel } from './learning-model';

export function createScene(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  });
  const scene = new Scene();
  const camera = new OrthographicCamera(-3.6, 3.6, 2.9, -2.9, 0.1, 35);
  camera.position.set(0, 4.15, 14);
  camera.lookAt(0, 0, 0);
  const model = createModel();
  scene.add(model.root);
  scene.add(new HemisphereLight(0xe5edff, 0x8ba0ff, 1.42));
  function light(color: number, intensity: number, x: number, y: number, z: number) {
    const source = new DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    scene.add(source);
  }
  light(0xfff1e0, 2.45, -4, 6, 4);
  light(0x86cbff, 3.8, 1, 3, -5);
  light(0x9abaff, 1.8, 5, 0, 1);
  light(0xffc282, 1.05, -4, -1, -2);

  return {
    resize(width: number) {
      renderer.setSize(width, Math.round((width * 29) / 36), false);
    },
    draw(time: number, x = 0, y = 0, scroll = 0) {
      model.pose(time, x, y, scroll);
      renderer.render(scene, camera);
    },
  };
}

export function attachScene(host: HTMLElement, canvas: HTMLCanvasElement) {
  const model = createScene(canvas);
  const hero = host.closest<HTMLElement>('.h-hero')!;
  let frame = 0,
    last = 0,
    time = 0,
    active = false;
  let x = 0,
    y = 0,
    targetX = 0,
    targetY = 0,
    scroll = 0;
  function resize() {
    const width = Math.round(
      Math.min(host.clientWidth * Math.min(Math.max(devicePixelRatio, 1.5), 2), 1240),
    );
    if (width > 0 && canvas.width !== width) {
      model.resize(width);
      model.draw(time, x, y, scroll);
    }
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (now - last < 31) return;
    const delta = Math.min((now - last) * 0.001, 0.065);
    last = now;
    time += delta;
    const ease = 1 - Math.exp(-6 * delta);
    x += (targetX - x) * ease;
    y += (targetY - y) * ease;
    scroll += (Math.min(1, window.scrollY / hero.offsetHeight) - scroll) * ease;
    model.draw(time, x, y, scroll);
  }
  function play(running: boolean) {
    active = running;
    cancelAnimationFrame(frame);
    if (active && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  hero.addEventListener('pointermove', (event) => {
    if (!active) return;
    const rect = hero.getBoundingClientRect();
    targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
  });
  function center() {
    targetX = targetY = 0;
  }
  hero.addEventListener('pointerleave', center);
  hero.addEventListener('pointercancel', center);
  hero.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'touch') center();
  });
  document.addEventListener('visibilitychange', () => play(active));
  canvas.addEventListener('webglcontextlost', () => {
    play(false);
    canvas.remove();
  });
  resize();
  host.append(canvas);
  new ResizeObserver(resize).observe(host);
  return play;
}
