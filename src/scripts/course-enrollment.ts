type Course = {
  id: number; name: string; duration?: string; modality?: string;
  registrationAmount?: number | null;
  commissions?: { availability: string; slots?: { day: string; start: string; end: string }[] }[];
};

async function loadEnrollmentDetails() {
  const panels = document.querySelectorAll<HTMLElement>('[data-campus-course]');
  if (!panels.length) return;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch('https://campus.tucapacitacion.com/api/autogestion/catalogo', {
      credentials: 'omit', cache: 'no-store', signal: controller.signal,
    });
    if (!response.ok) throw new Error('catalog unavailable');
    const data = await response.json();
    if (!Array.isArray(data.courses)) throw new Error('invalid catalog');
    for (const panel of panels) {
      const status = panel.querySelector<HTMLElement>('[data-enrollment-status]');
      const details = panel.querySelector<HTMLDListElement>('[data-enrollment-details]');
      const course: Course | undefined = data.courses.find((item: Course) => String(item.id) === panel.dataset.campusCourse);
      if (!status || !details) continue;
      if (!course) {
        status.textContent = 'Este curso requiere confirmar su próxima apertura con secretaría.';
        const link = panel.querySelector<HTMLAnchorElement>('[data-enrollment-link]');
        if (link) { link.href = 'https://campus.tucapacitacion.com/?autogestion=true&origen=web'; link.textContent = 'Ver cursos disponibles'; }
        continue;
      }
      const add = (label: string, value: string) => {
        const pair = document.createElement('div');
        const term = document.createElement('dt'), description = document.createElement('dd');
        term.textContent = label; description.textContent = value;
        pair.append(term, description); details.append(pair);
      };
      if (typeof course.duration === 'string' && course.duration.trim()) add('Duración', course.duration);
      if (typeof course.modality === 'string' && course.modality.trim()) add('Modalidad', course.modality);
      if (typeof course.registrationAmount === 'number' && Number.isFinite(course.registrationAmount) && course.registrationAmount >= 0) {
        add('Matrícula', course.registrationAmount === 0 ? 'Sin cargo de matrícula' : new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(course.registrationAmount));
      } else add('Matrícula', 'A confirmar con secretaría. Podés preinscribirte ahora.');
      const schedules = (Array.isArray(course.commissions) ? course.commissions : [])
        .filter(item => item.availability === 'available')
        .map(item => (Array.isArray(item.slots) ? item.slots : []).map(slot => `${slot.day} ${slot.start} a ${slot.end}`).join(' / '))
        .filter(Boolean);
      add('Horarios de inscripción', schedules.length ? [...new Set(schedules)].join(' · ') : 'Podés proponer un día y horario para un grupo en formación.');
      status.textContent = 'Información actualizada desde el instituto.';
      details.hidden = false;
    }
  } catch {
    for (const panel of panels) {
      const status = panel.querySelector<HTMLElement>('[data-enrollment-status]');
      if (status) status.textContent = 'No pudimos consultar los horarios en este momento. Podés continuar al campus o consultar por WhatsApp.';
    }
  } finally { window.clearTimeout(timer); }
}
void loadEnrollmentDetails();
