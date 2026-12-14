import {
  corridorEnd,
  depth,
  hall,
  entranceZ,
  groundAt,
  levels,
  steps,
  receptionDepth,
} from './places';
import { Raycaster, Vector2, Vector3, type PerspectiveCamera } from 'three';

export type Barrier = { x: number; z: number; w: number; d: number };
type Point = { x: number; z: number };
export type Pose = Point & { yaw: number; pitch: number };

const radius = 0.22;
const minX = -hall + radius,
  maxX = hall + depth - radius;
const minZ = corridorEnd + radius,
  maxZ = entranceZ + 0.18;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const smooth = (t: number) => t * t * (3 - 2 * t);

function floorPlan(obstacles: Barrier[]) {
  const boxes = obstacles.map(({ x, z, w, d }) => ({ x, z, w: w / 2, d: d / 2 }));

  // Sweep the whole player disc along each segment, including the rounded corners.
  // With padding zero this is the line of sight of a ray to the floor.
  function clear(a: Point, b: Point, padding = radius) {
    if (b.x < minX || b.z < minZ || b.x > maxX || b.z > maxZ) return false;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const hx = Math.abs(dx) / 2,
      hz = Math.abs(dz) / 2;
    const mx = (a.x + b.x) / 2,
      mz = (a.z + b.z) / 2;
    const length2 = dx * dx + dz * dz;
    for (const box of boxes) {
      const x = box.x - mx,
        z = box.z - mz;
      const ex = Math.abs(x) - hx,
        ez = Math.abs(z) - hz;
      if (ex > box.w + padding || ez > box.d + padding) continue;
      // Two crossing rectangles make up the straight sides of the expanded barrier.
      const gap = Math.abs(x * dz - z * dx) / 2 - box.w * hz - box.d * hx;
      if ((ez <= box.d && gap <= padding * hz) || (ex <= box.w && gap <= padding * hx))
        return false;
      if (!padding) continue;
      for (let i = -1; i <= 1; i += 2) {
        for (let j = -1; j <= 1; j += 2) {
          const cx = box.x + i * box.w - a.x,
            cz = box.z + j * box.d - a.z;
          const t = length2 ? clamp((cx * dx + cz * dz) / length2, 0, 1) : 0;
          if ((cx - t * dx) ** 2 + (cz - t * dz) ** 2 <= padding * padding) return false;
        }
      }
    }
    return true;
  }

  // Small, static grid with a blocked border. Flooding four neighbours avoids
  // diagonal corner cuts. Exact segment tests below remove the grid staircase.
  // Leave a connected path through the narrower aisles beside the benches.
  const step = 0.075;
  const cols = Math.floor((maxX - minX) / step) + 3;
  const rows = Math.floor((maxZ - minZ) / step) + 3;
  const free = new Uint8Array(rows * cols);
  const parent = new Int32Array(free.length);
  const queue = new Int32Array(free.length);
  const neighbours = [1, -1, cols, -cols];
  function point(i: number): Point {
    return {
      x: minX + ((i % cols) - 1) * step,
      z: minZ + (Math.floor(i / cols) - 1) * step,
    };
  }
  for (let row = 1; row < rows - 1; row++) free.fill(1, row * cols + 1, (row + 1) * cols - 1);
  for (const box of boxes) {
    const left = Math.max(1, 1 + Math.ceil((box.x - box.w - radius - minX) / step));
    const right = Math.min(cols - 2, 1 + Math.floor((box.x + box.w + radius - minX) / step));
    const first = Math.max(1, 1 + Math.ceil((box.z - box.d - radius - minZ) / step));
    const last = Math.min(rows - 2, 1 + Math.floor((box.z + box.d + radius - minZ) / step));
    if (left <= right)
      for (let row = first; row <= last; row++)
        free.fill(0, row * cols + left, row * cols + right + 1);
  }

  // Attach arbitrary, non-grid positions without snapping visitors through a wall.
  function nearest(p: Point, requireSight: boolean) {
    let best = -1,
      score = Infinity;
    for (let i = 0; i < free.length; i++) {
      if (!free[i]) continue;
      const cell = point(i);
      const d = (cell.x - p.x) ** 2 + (cell.z - p.z) ** 2;
      if (d >= score || (requireSight && (d > 0.6 ** 2 || !clear(p, cell)))) continue;
      best = i;
      score = d;
    }
    return best;
  }
  function fit(p: Pose): Pose {
    if (clear(p, p)) return { ...p };
    const i = nearest(p, false);
    return i === -1 ? { ...p } : { ...p, ...point(i) };
  }
  function path(start: Point, goal: Point): Point[] | null {
    if (clear(start, goal)) return [start, goal];
    const from = nearest(start, true),
      to = nearest(goal, true);
    if (from < 0 || to < 0) return null;
    parent.fill(-1);
    parent[from] = from;
    queue[0] = from;
    let head = 0,
      tail = 1;
    while (head < tail && parent[to] === -1) {
      const current = queue[head++];
      for (const offset of neighbours) {
        const next = current + offset;
        if (!free[next] || parent[next] !== -1) continue;
        parent[next] = current;
        queue[tail++] = next;
      }
    }
    if (parent[to] === -1) return null;
    const reversed = [goal];
    for (let i = to; i !== from; i = parent[i]) reversed.push(point(i));
    reversed.push(point(from));
    const result = [start];
    for (let end = reversed.length - 1; end >= 0;) {
      let i = 0;
      while (i <= end && !clear(result[result.length - 1], reversed[i])) i++;
      if (i > end) return null;
      result.push(reversed[i]);
      end = i - 1;
    }
    return result;
  }
  return { clear, fit, path };
}

export function navigate(
  canvas: HTMLCanvasElement,
  camera: PerspectiveCamera,
  obstacles: Barrier[],
  initial: Pose,
  onTap: (ray: Raycaster) => boolean,
) {
  const plan = floorPlan(obstacles);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ray = new Raycaster(),
    ndc = new Vector2(),
    hit = new Vector3();
  const pose = plan.fit(initial);
  const keys = new Set<string>();
  let strafe = 0,
    forward = 0,
    dirty = true;
  let drag: { id: number; x: number; y: number; looking: boolean } | null = null;
  let travel: ((dt: number) => void) | null = null;

  function sync() {
    camera.position.set(pose.x, 1.53 + groundAt(pose.z), pose.z);
    camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
  }
  sync();

  function move(side: number, ahead: number) {
    strafe = clamp(side, -1, 1);
    forward = clamp(ahead, -1, 1);
    if (strafe || forward) travel = null;
  }
  function stop() {
    keys.clear();
    strafe = forward = 0;
    travel = null;
    drag = null;
  }

  function go(destination: Pose) {
    stop();
    const start = { ...pose },
      end = plan.fit(destination);
    const path = plan.path(start, end);
    if (!path) return;
    const lengths = [0];
    for (let i = 1; i < path.length; i++)
      lengths.push(lengths[i - 1] + distance(path[i - 1], path[i]));
    const length = lengths[lengths.length - 1];
    const angle = turn(end.yaw - start.yaw);
    const duration = Math.min(2.7, Math.max(0.4 + length / 3.4, Math.abs(angle) * 0.48));
    // When changing rooms, follow the hall between the two turns. Walking
    // backwards to the street keeps the entrance in view without a full spin.
    const alongHall = end.x >= hall && Math.abs(end.z - start.z) > 3.8;
    const heading = end.z < start.z ? 0 : Math.PI;
    const turnIn = turn(heading - start.yaw);
    const turnOut = turn(end.yaw - heading);
    const bend = Math.min(length * 0.46, Math.max(3.25, length * 0.29));
    let elapsed = 0,
      segment = 1;
    travel = (dt) => {
      dirty = true;
      elapsed += dt;
      if (reduced.matches || elapsed >= duration) {
        Object.assign(pose, end);
        travel = null;
        return;
      }
      const progress = smooth(elapsed / duration),
        covered = length * progress;
      while (segment < path.length - 1 && lengths[segment] < covered) segment++;
      const a = path[segment - 1],
        b = path[segment];
      const t = (covered - lengths[segment - 1]) / (lengths[segment] - lengths[segment - 1] || 1);
      pose.x = a.x + (b.x - a.x) * t;
      pose.z = a.z + (b.z - a.z) * t;
      const arriving = start.z > receptionDepth && end.z < steps[0];
      pose.yaw = alongHall
        ? start.yaw +
          turnIn * smooth(Math.min(1, covered / bend)) +
          turnOut * smooth(Math.max(0, 1 - (length - covered) / bend))
        : start.yaw + angle * progress;
      pose.pitch =
        start.pitch + (end.pitch - start.pitch) * (arriving ? Math.min(1, progress * 2) : progress);
    };
    if (reduced.matches) {
      travel(0);
      sync();
    }
  }

  function tap(x: number, y: number) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    ndc.set((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height);
    sync();
    ray.setFromCamera(ndc, camera);
    if (onTap(ray)) return;
    const { direction, origin } = ray.ray;
    if (direction.y >= 0) return;
    // Pick the closest visible tread or riser, including the raised doorstep.
    let nearest = Infinity;
    for (const [i, level] of levels.entries()) {
      const t = (level - origin.y) / direction.y;
      const z = origin.z + direction.z * t;
      if (z >= (steps[i - 1] ?? -Infinity) && z <= (steps[i] ?? Infinity))
        nearest = Math.min(t, nearest);
      if (i >= steps.length || direction.z >= 0) continue;
      const face = (steps[i] - origin.z) / direction.z;
      const y = origin.y + face * direction.y;
      if (face > 0 && y <= level && y >= levels[i + 1]) nearest = Math.min(face, nearest);
    }
    if (!Number.isFinite(nearest)) return;
    ray.ray.at(nearest, hit);
    if (!plan.clear(pose, hit, 0) || !plan.clear(hit, hit) || distance(hit, pose) < 0.08) return;
    go({ x: hit.x, z: hit.z, yaw: Math.atan2(pose.x - hit.x, pose.z - hit.z), pitch: -0.1 });
  }

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, looking: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.looking && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 8 : 4)) return;
    drag.looking = true;
    travel = null;
    const sensitivity = e.pointerType === 'touch' ? 0.005 : 0.0036;
    pose.yaw -= dx * sensitivity;
    pose.pitch = clamp(pose.pitch - dy * sensitivity, -1.32, 1.28);
    drag.x = e.clientX;
    drag.y = e.clientY;
    dirty = true;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const click = !drag.looking;
    drag = null;
    if (click) tap(e.clientX, e.clientY);
  });
  for (const event of ['pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(event, (e) => {
      if (drag?.id === e.pointerId) drag = null;
    });
  }

  const controls = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
  ]);
  const blocked = () =>
    document.activeElement?.closest('input,textarea,select,[contenteditable="true"]') ||
    document.querySelector('dialog[open], #seller:not([hidden])');
  window.addEventListener('keydown', (e) => {
    if (
      !controls.has(e.code) ||
      e.defaultPrevented ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.isComposing ||
      blocked()
    )
      return;
    if (e.repeat && !keys.has(e.code)) return;
    e.preventDefault();
    keys.add(e.code);
    travel = null;
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', stop);

  function update(dt: number) {
    if (travel) travel(dt);
    if (keys.size && blocked()) keys.clear();
    if (keys.size || strafe || forward) {
      const delta = clamp(dt, 0, 0.1);
      const rotation = Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'));
      const side = strafe + Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
      const ahead =
        forward +
        Number(keys.has('KeyW') || keys.has('ArrowUp')) -
        Number(keys.has('KeyS') || keys.has('ArrowDown'));
      const step = (2.3 * delta) / Math.max(1, Math.hypot(side, ahead));
      pose.yaw += rotation * delta * 1.85;
      const sin = Math.sin(pose.yaw),
        cos = Math.cos(pose.yaw);
      const x = pose.x + (side * cos - ahead * sin) * step;
      const z = pose.z - (side * sin + ahead * cos) * step;
      // Slide along a blocked axis instead of locking the player against desks.
      const lastX = pose.x,
        lastZ = pose.z;
      if (plan.clear(pose, { x, z })) {
        pose.x = x;
        pose.z = z;
      } else if (plan.clear(pose, { x, z: pose.z })) pose.x = x;
      else if (plan.clear(pose, { x: pose.x, z })) pose.z = z;
      if (rotation || pose.x !== lastX || pose.z !== lastZ) dirty = true;
    }
    if (!dirty) return false;
    dirty = false;
    sync();
    return true;
  }
  return { go, update, move, stop };
}
