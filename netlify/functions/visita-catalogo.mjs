export const config = { path: '/api/visita-catalogo' };

const catalogUrl = 'https://campus.tucapacitacion.com/api/enrollment/catalog';
const weekdays = new Set([
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
]);
const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function text(value) {
  if (typeof value !== 'string') return;
  const result = value.trim();
  if (result && result.length <= 160 && !/[<>\p{Cc}]/u.test(result)) return result;
}

function schedule(commission) {
  const { name, slots } = commission;
  if (!text(name) || !Array.isArray(slots) || !slots.length) return;
  const hours = [];
  for (const slot of slots) {
    if (
      !weekdays.has(slot?.day) ||
      typeof slot.start !== 'string' ||
      typeof slot.end !== 'string' ||
      !time.test(slot.start) ||
      !time.test(slot.end) ||
      slot.start >= slot.end
    ) {
      return;
    }
    hours.push(`${slot.day} ${slot.start} a ${slot.end}`);
  }
  // El campus distingue las comisiones virtuales por el sufijo -AV.
  const mode = /-AV$/i.test(name) ? 'Virtual' : 'Presencial';
  return `${mode} · ${hours.join(' / ')}`;
}

function publicCourse(course) {
  const name = text(course?.name);
  if (!name || !Number.isSafeInteger(course.id) || course.id <= 0) return;

  const schedules = new Set();
  const consultSchedules = new Set();
  const startedSchedules = new Set();
  for (const group of Array.isArray(course.commissions) ? course.commissions : []) {
    if (group?.canEnroll !== true || typeof group.started !== 'boolean') continue;
    if (!['available', 'consult'].includes(group.availability)) continue;
    if (['cerrada', 'finalizada', 'pausada'].includes(group.state)) continue;
    if (!group.started && group.state === 'cursando') continue;
    const label = schedule(group);
    if (!label) continue;
    if (group.started) startedSchedules.add(label);
    else if (group.availability === 'available') schedules.add(label);
    else consultSchedules.add(label);
  }

  // No convertir una matrícula ausente en cero ni un precio total en cuota.
  const { registrationAmount, priceAmount, priceLabel } = course;
  const monthlyAmount =
    priceLabel === 'Cuota mensual' && Number.isFinite(priceAmount) && priceAmount > 0
      ? priceAmount
      : undefined;
  return {
    id: course.id,
    name,
    modality: text(course.modality),
    duration: text(course.duration),
    registrationAmount:
      Number.isFinite(registrationAmount) && registrationAmount >= 0
        ? registrationAmount
        : undefined,
    monthlyAmount,
    // El formulario exige precio vigente. El cupo lo confirma el campus.
    canEnroll:
      !!monthlyAmount && schedules.size + consultSchedules.size + startedSchedules.size > 0,
    schedules: [...schedules],
    consultSchedules: [...consultSchedules],
    startedSchedules: [...startedSchedules],
  };
}

export default async function catalog(request) {
  if (request.method !== 'GET') {
    return Response.json(
      { error: 'Solo se admite la consulta del catálogo.' },
      { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } },
    );
  }
  try {
    const response = await fetch(catalogUrl, {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      credentials: 'omit',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (!Array.isArray(data?.courses)) throw new Error();
    const courses = data.courses.map(publicCourse).filter(Boolean);
    if (!courses.length || new Set(courses.map((c) => c.id)).size !== courses.length) {
      throw new Error();
    }
    return Response.json(
      { courses },
      {
        headers: {
          'Cache-Control': 'public, max-age=0, must-revalidate',
          'Netlify-CDN-Cache-Control': 'public, s-maxage=60, must-revalidate',
        },
      },
    );
  } catch {
    return Response.json(
      { error: 'No pudimos consultar el catálogo. Revisá los horarios y aranceles en el campus.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
