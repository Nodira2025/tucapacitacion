import { courses } from '../../data/courses';
import { campusCourseIds, enrollmentUrl } from '../../data/enrollment';
import { whatsapp } from '../../data/site';
import { advise, type Course } from './advisor';

const fallback: Course[] = courses
  .map((c) => ({ id: campusCourseIds[c.slug], name: c.name }))
  .filter((c) => !!c.id);
let available: Course[] | undefined;
let expires = 0;
let pending: Promise<Course[]> | undefined;
function catalog() {
  if (available && Date.now() < expires) return Promise.resolve(available);
  if (!pending) {
    pending = fetch('/api/visita-catalogo', { signal: AbortSignal.timeout(7000) })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const { courses } = await r.json();
        if (!Array.isArray(courses) || !courses.length) throw new Error();
        available = courses;
        expires = Date.now() + 60_000;
        return courses;
      })
      .catch(() => fallback)
      .finally(() => {
        pending = undefined;
      });
  }
  return pending!;
}

export function advisorPanel(onOpen: () => void) {
  const panel = document.querySelector<HTMLElement>('#seller')!;
  const trigger = document.querySelector<HTMLButtonElement>('#ask')!;
  const log = document.querySelector<HTMLElement>('#log')!;
  const form = document.querySelector<HTMLFormElement>('#chat-form')!;
  const input = document.querySelector<HTMLInputElement>('#question')!;
  const human = document.querySelector<HTMLAnchorElement>('#human')!;
  const defaultContact = human.href;
  let selected: number | undefined;
  let busy = false;

  function message(text: string, cls = '') {
    const p = document.createElement('p');
    p.className = cls;
    p.textContent = text;
    log.append(p);
    return p;
  }
  function suggestions(questions: string[], kind = '', mode = '') {
    if (!questions.length) return;
    const box = document.createElement('div');
    box.className = 'suggest ' + kind;
    for (const question of questions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.question = mode ? question + ' ' + mode : question;
      btn.textContent = question;
      box.append(btn);
    }
    log.append(box);
  }
  async function respond(query: string) {
    if (!query || busy) return;
    busy = true;
    form.querySelector('button')!.disabled = true;
    log.querySelectorAll('.suggest,.enroll').forEach((item) => item.remove());
    const mine = message(query, 'mine');
    const loading = message('Consultando cursos…', 'typing');
    log.scrollTop = log.scrollHeight;
    try {
      const list = await catalog();
      const reply = advise(query, list, selected);
      loading.remove();
      selected = reply.selected;
      const current = list.find((c) => c.id === selected);
      human.href = current
        ? whatsapp('Hola, me interesa ' + current.name + '. ¿Me ayudan con la inscripción?')
        : defaultContact;
      if (list === fallback)
        message(
          'Estoy sin conexión al catálogo del campus. Los horarios y aranceles se consultan con secretaría.',
          'notice',
        );
      message(reply.text);
      if (reply.enroll && current?.canEnroll && Number.isSafeInteger(current.id)) {
        const link = document.createElement('a');
        const url = new URL(enrollmentUrl());
        url.searchParams.set('curso', String(current.id));
        link.href = url.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className = 'enroll';
        link.textContent = 'Preinscribirme en ' + current.name + ' ↗';
        log.append(link);
      }
      if (reply.choices) {
        const names = new Map(list.map((c) => [c.id, c.name]));
        suggestions(
          reply.choices.map((id) => names.get(id)!).filter(Boolean),
          'choices',
          reply.mode,
        );
      }
      suggestions(reply.suggestions ?? []);
    } catch {
      loading.textContent =
        'No pude responder ahora. Podés volver a intentar o hablar con secretaría por WhatsApp.';
      suggestions(['Ver todos los cursos']);
    } finally {
      busy = false;
      form.querySelector('button')!.disabled = false;
      log.scrollTop = mine.offsetTop - 10;
    }
  }
  function close() {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus({ preventScroll: true });
  }
  function open(prompt?: string) {
    onOpen();
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    if (prompt) void respond(prompt);
    else void catalog();
    if (matchMedia('(pointer:fine)').matches) input.focus({ preventScroll: true });
    else document.getElementById('close-chat')!.focus({ preventScroll: true });
  }
  trigger.onclick = () => open();
  document.getElementById('close-chat')!.onclick = close;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) close();
  });
  form.onsubmit = (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q || busy) return;
    input.value = '';
    void respond(q);
  };
  log.onclick = (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('button[data-question]');
    if (button?.dataset.question) void respond(button.dataset.question);
  };
  return { open, close };
}
