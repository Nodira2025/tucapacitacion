import { places } from './places';
import { advisorPanel } from './chat';
import type { startTour } from './scene';

type Tour = Awaited<ReturnType<typeof startTour>>;
const canvas = document.querySelector<HTMLCanvasElement>('#world')!;
const still = document.querySelector<HTMLImageElement>('#still')!;
const hint = document.getElementById('hint')!;
const stick = document.getElementById('stick')!;
const handle = stick.querySelector('span')!;
const loading = document.getElementById('loading')!;
const rooms = document.querySelectorAll<HTMLButtonElement>('[data-room]');
const seller = document.getElementById('seller')!;
const plan = document.querySelector<HTMLDialogElement>('#plan')!;
const help = document.querySelector<HTMLDialogElement>('#help')!;
let tour: Tour | undefined,
  current = -1,
  requested = 0;
function dismiss() {
  hint.hidden = true;
}
const advisor = advisorPanel(() => {
  dismiss();
  tour?.stop();
});
function locate(i: number) {
  if (current === i) return;
  current = i;
  document.getElementById('where')!.textContent = places[i].name;
  const activity = document.getElementById('activity')!;
  activity.textContent = places[i].title;
  activity.hidden = !places[i].title;
  rooms.forEach((btn) => {
    if (Number(btn.dataset.room) === i) btn.setAttribute('aria-current', 'location');
    else btn.removeAttribute('aria-current');
  });
}
function slide(index: number) {
  locate(index);
  still.alt =
    'Vista ilustrativa del local. ' +
    [places[index].name, places[index].title].filter(Boolean).join(' — ');
  still.src = '/visita-3d/sala-' + index + '.webp';
}
function fallback() {
  tour?.dispose();
  tour = undefined;
  canvas.hidden = stick.hidden = loading.hidden = true;
  still.hidden = false;
  slide(Math.max(0, current));
  document.getElementById('stage')!.classList.add('gallery');
  hint.textContent = 'Vista por imágenes · Elegí una sala en el plano';
  hint.hidden = false;
  document.getElementById('instructions')!.textContent =
    'Tu navegador está mostrando vistas fijas. Elegí el ambiente en el plano o en la barra de salas y consultá los cursos con el asesor virtual.';
}
async function init() {
  locate(0);
  try {
    const { startTour } = await import('./scene');
    tour = await startTour(canvas, locate, (question) => advisor.open(question));
    canvas.addEventListener('webglcontextlost', fallback, { once: true });
    loading.hidden = true;
    stick.hidden = false;
    hint.hidden = false;
    if (requested !== 0) tour.go(places[requested]);
  } catch (error) {
    console.warn('Visita en modo imágenes.', error);
    fallback();
  }
}
void init();

for (const dialog of [plan, help]) {
  document.getElementById(dialog.id + '-btn')!.onclick = () => {
    if (!seller.hidden) advisor.close();
    tour?.stop();
    dismiss();
    dialog.showModal();
  };
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
}
rooms.forEach(
  (btn) =>
    (btn.onclick = () => {
      requested = Number(btn.dataset.room);
      if (plan.open) plan.close();
      if (!seller.hidden) advisor.close();
      dismiss();
      if (tour) tour.go(places[requested]);
      else if (!still.hidden) slide(requested);
    }),
);
canvas.addEventListener('pointerdown', () => {
  if (!seller.hidden) advisor.close();
  dismiss();
});
window.addEventListener('keydown', (e) => {
  if (e.code.startsWith('Arrow') || ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) dismiss();
});

let pointer = -1;
function steer(e: PointerEvent) {
  if (pointer !== e.pointerId) return;
  const rect = stick.getBoundingClientRect();
  const dx = e.clientX - rect.x - rect.width / 2,
    dy = e.clientY - rect.y - rect.height / 2;
  const scale = Math.max(rect.width * 0.31, Math.hypot(dx, dy));
  tour?.move(dx / scale, -dy / scale);
  handle.style.transform =
    'translate(' +
    (dx / scale) * rect.width * 0.26 +
    'px,' +
    (dy / scale) * rect.height * 0.26 +
    'px)';
}
stick.onpointerdown = (e) => {
  if (pointer !== -1) return;
  if (!seller.hidden) advisor.close();
  dismiss();
  pointer = e.pointerId;
  stick.setPointerCapture(pointer);
  steer(e);
};
stick.onpointermove = steer;
stick.onlostpointercapture = () => {
  pointer = -1;
  handle.style.transform = '';
  tour?.move(0, 0);
};
