import { courses as localCourses } from '../../data/courses';
import { campusCourseIds } from '../../data/enrollment';
import { site } from '../../data/site';

export interface Course {
  id: number;
  name: string;
  modality?: string;
  duration?: string;
  registrationAmount?: number;
  monthlyAmount?: number;
  canEnroll?: boolean;
  schedules?: string[];
  consultSchedules?: string[];
  startedSchedules?: string[];
}

interface Reply {
  text: string;
  choices?: number[];
  mode?: string;
  selected?: number;
  enroll?: boolean;
  suggestions?: string[];
}

// Only the academic ID establishes a course's identity. The visitor's words
// help find it, never infer its price, schedule or eligibility.
const local = new Map(localCourses.map((course) => [campusCourseIds[course.slug], course]));
const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const contains = (text: string, phrase: string) => !!phrase && ` ${text} `.includes(` ${phrase} `);
const aliases: Record<string, RegExp> = {
  'secretario-administrativo':
    /\b(secretarios?|secretariado|auxiliar administrativ[ao]|archivos|trabajo de oficina)\b/,
  'cajero-comercial': /\b(cajer[oa]s?|caja|arqueo|supermercado)\b/,
  'reparacion-de-celulares':
    /\b(celus?|celular(?:es)?|smartphones?|movil(?:es)?|(?:reparar|arreglar|reparacion de) (?:mi |el |los )?telefonos?|cambio de pantallas?)\b/,
  'tecnico-en-refrigeracion':
    /\b(refrigeracion|refrigerador(?:es)?|aires? acondicionados?|heladeras?|climatizacion)\b/,
  electricidad: /\b(electricidad|electricistas?|electric[oa]s?|cableado)\b/,
  'operador-de-pc':
    /\b(operador[a]? de pc|word|excel|office|windows|power ?point|ofimatica|computacion basica|(?:usar|manejar) (?:la |una )?(?:pc|compu|computadora))\b/,
  'diseno-grafico': /\b(diseno|disenar|photoshop|illustrator|logos?|piezas graficas)\b/,
  programacion:
    /\b(programacion|programar|programador[a]?|software|codigo|desarrollo web|webs?|python|javascript)\b/,
  'marketing-digital':
    /\b(marketing|redes sociales|community manager|publicidad|seo|manejar redes|contenido digital)\b/,
  'estetica-integral': /\b(estetica|esteticista|tratamientos corporales|cuidado de la piel)\b/,
  'peluqueria-profesional':
    /\b(peluqueria|peluquer[oa]s?|colorimetria|peinados?|tintura|corta(?:r|s) (?:el )?(?:pelo|cabello)|cortes? de (?:pelo|cabello))\b/,
  'barberia-y-peluqueria-masculina':
    /\b(barberia|barber[oa]s?|barbas?|afeitado|cortes? masculinos?|peluqueria masculina|(?:peluqueria|cortes?) (?:para |de )?(?:hombres?|caballeros?))\b/,
  'acompanante-terapeutico': /\b(acompanantes?|acompanamiento|terapeutic[oa]s?|salud mental|at)\b/,
  'masajista-profesional': /\b(masajistas?|masajes?|masoterapia|descontracturantes?)\b/,
  'lengua-de-senas': /\b((?:lengua|lenguaje) (?:de )?senas|senas|lsa|personas sordas)\b/,
  'auxiliar-en-veterinaria': /\b(veterinari[ao]s?|animal(?:es)?|mascotas?|perros?|gatos?)\b/,
  'asistente-paramedico':
    /\b(paramedic[oa]s?|primeros auxilios|emergencias?|ambulancias?|prehospitalaria)\b/,
  'auxiliar-en-farmacia': /\b(farmacias?|farmaceutic[oa]s?|medicamentos?|farmacologia|farma)\b/,
  'agente-sanitario': /\b(sanitari[oa]s?|salud comunitaria|promocion de la salud)\b/,
  cosmetologia: /\b(cosmetologia|cosmetolog[oa]s?|limpieza facial|faciales?|cuidado de la piel)\b/,
};
const fields: Record<string, RegExp> = {
  Administrativa:
    /\b(administracion|administrativ[oa]s?|oficinas?|comercio|facturacion|atencion al (?:cliente|publico))\b/,
  Técnica: /\b(oficios?|tecnic[oa]s?|arreglar|reparar|reparaciones|mantenimiento|herramientas)\b/,
  Informática:
    /\b(informatica|tecnologia|computacion|computadoras?|compu|pc|digitales?|sistemas|it)\b/,
  Belleza: /\b(belleza|cuidado personal|imagen personal|cabellos?|pelo)\b/,
  Salud: /\b(salud|cuidar personas|cuidado de personas|pacientes?|sanidad)\b/,
};

const all = 'Ver todos los cursos';
const fees = '¿Cuánto cuesta?';
const times = '¿Qué horarios hay?';
const length = '¿Cuánto dura?';
const signup = 'Quiero inscribirme';
const topics = '¿Qué voy a aprender?';
const explore = ['Cursos presenciales', 'Cursos virtuales', all];
const interests = ['Salud', 'Belleza', 'Informática', 'Oficios técnicos', 'Administración'];
const pesos = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 0,
});

function prices(course: Course) {
  const { registrationAmount: registration, monthlyAmount: monthly } = course;
  const fee =
    registration === 0
      ? 'La matrícula es sin cargo.'
      : registration && registration > 0 && Number.isFinite(registration)
        ? `La matrícula es de ${pesos.format(registration)}.`
        : 'Consultá la matrícula con secretaría.';
  const installment =
    monthly && monthly > 0 && Number.isFinite(monthly)
      ? `La cuota mensual publicada es de ${pesos.format(monthly)}.`
      : 'El valor de la cuota está a confirmar.';
  return `${installment} ${fee} Preguntá también por materiales, examen y certificación, que pueden cobrarse aparte.`;
}

function scheduleFilter(text: string) {
  const remote =
    /\b(virtual(?:es)?|on ?line|en linea|zoom|a distancia|desde (?:mi )?casa|remot[oa]s?|en vivo)\b/.test(
      text,
    );
  const onSite = /\b(presencial(?:es)?|en (?:la )?sede|en el aula)\b/.test(text);
  const mode = /\bsemi ?presencial(?:es)?\b/.test(text)
    ? 'semipresencial'
    : remote === onSite
      ? ''
      : remote
        ? 'virtual'
        : 'presencial';
  const days =
    text
      .match(/\b(lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)\b/g)
      ?.map((day) => day.replace(/os$/, 'o')) ?? [];
  const period = /\b(manana[s]?|tardes?|noches?)\b/.exec(text)?.[1];
  const matches = (slot: string) => {
    const normalized = normalize(slot);
    if (mode && !contains(normalized, mode)) return false;
    return slot.split('/').some((part) => {
      if (days.length && !days.some((day) => contains(normalize(part), day))) return false;
      if (!period) return true;
      const hour = Number(part.match(/(\d{1,2}):\d\d/)?.[1]);
      return period.startsWith('m')
        ? hour < 12
        : period.startsWith('t')
          ? hour >= 12 && hour < 18
          : hour >= 18;
    });
  };
  const groups = (course: Course) =>
    [
      { label: 'Horarios publicados', slots: course.schedules || [] },
      { label: 'A confirmar con secretaría', slots: course.consultSchedules || [] },
      {
        label: 'Grupos ya iniciados. Consultá si podés sumarte',
        slots: course.startedSchedules || [],
      },
    ]
      .map((group) => ({ ...group, slots: group.slots.filter(matches) }))
      .filter((group) => group.slots.length);
  return {
    active: !!(mode || days.length || period),
    mode,
    hasSlots: (course: Course) => groups(course).length > 0,
    describe(course: Course) {
      const list = groups(course);
      if (!list.length)
        return course.canEnroll === undefined
          ? 'No pude consultar los horarios del campus en este momento. Podés pedirlos por WhatsApp.'
          : 'No tengo un horario confirmado para esa consulta. Preguntá por la próxima comisión en secretaría.';
      return list.map(({ label, slots }) => `${label} — ${slots.join(' · ')}.`).join('\n');
    },
  };
}

// Pure per-turn logic. No transcript, personal details or device storage.
export function advise(question: string, courses: Course[], selected?: number): Reply {
  const text = normalize(question.slice(0, 600)).replace(
    /^(?:hola |buen(?:os dias|as tardes|as noches| dia)\b *)+/,
    '',
  );
  const choose = (message: string, list: Course[], suggestions: string[] = [all]): Reply => ({
    text: message,
    choices: list.map((c) => c.id),
    suggestions,
  });
  const previous = courses.find((course) => course.id === selected);
  const exact =
    text &&
    courses.find(
      (course) =>
        normalize(course.name) === text || normalize(local.get(course.id)?.name || '') === text,
    );
  const named = exact
    ? [exact]
    : courses.filter((course) => {
        const info = local.get(course.id);
        if (contains(text, normalize(course.name))) return true;
        if (!info) return false;
        if (
          info.slug === 'peluqueria-profesional' &&
          /peluqueria (?:masculina|para hombres|para caballeros|de hombres|de caballeros)/.test(
            text,
          )
        )
          return false;
        return contains(text, normalize(info.name)) || aliases[info.slug]?.test(text);
      });
  const field = Object.keys(fields).filter((name) => fields[name].test(text));
  const filter = scheduleFilter(text);
  const wantsCertificate =
    /\b(certific\w*|diplomas?|titulos?|aval\w*|validez|oficial|puntaje)\b/.test(text);
  const wantsPrice =
    /\b(precios?|arancel\w*|costos?|cuotas?|matricula|mensualidad|cuanto (?:me )?(?:cuesta|sale|es|vale|pago|pagar|cobran|hay que pagar)|valor(?:es)?|gratis|gratuit\w*|descuentos?|becas?|promocion(?:es)?)\b/.test(
      text,
    );
  const wantsLength = /\b(dura\w*|meses|cuanto tiempo|cuanto tarda)\b/.test(text);
  const wantsStart =
    /\b(empiez\w*|comienz\w*|comenz\w*|arranc\w*|inicia\w*|inicio|fecha\w*)\b/.test(text);
  const wantsSchedule =
    filter.active ||
    wantsStart ||
    /\b(horarios?|turnos?|dias?|vacantes?|cupos?|comision\w*|disponibilidad|cuando|ya empezo|a que hora)\b/.test(
      text,
    );
  const wantsMode = /\b(modalidad\w*|como se cursa|como se estudia)\b/.test(text);
  const wantsEnrollment =
    /\b((?:pre)?inscri\w*|anot\w*|registrarme|matricularme|sumarme|reservar|requisitos|como empiezo)\b/.test(
      text,
    );
  const wantsContent =
    /\b(temario|programa|aprend\w*|contenido\w*|ense\w*|de que (?:se )?trata)\b/.test(text);
  const help =
    /\b(direccion|ubicacion|donde (?:queda\w*|estan?|se encuentran|es la sede)|como lleg(?:o|ar)|horarios? de atencion|contacto|whatsapp|hablar con (?:un asesor|alguien|secretaria)|atencion de secretaria)\b/.test(
      text,
    ) ||
    (!named.length && /\b(telefono|secretaria|direccion|sede|local)\b/.test(text));
  const browse =
    /\b(cursos|ver todos|catalogo|otra area|cambiar de curso|que (?:opciones|puedo estudiar|ofrecen|me recomendas))\b/.test(
      text,
    );
  const unknownCourse =
    !named.length &&
    !field.length &&
    /\b(?:curso de|el de|anotarme en|inscribirme en|estudiar) (?!ese\b|este\b|el\b|un\b|a distancia\b|desde\b|en\b|virtual\b|presencial\b|online\b|los\b)\w+/.test(
      text,
    );
  const ask =
    wantsPrice ||
    wantsLength ||
    wantsSchedule ||
    wantsEnrollment ||
    wantsContent ||
    wantsMode ||
    wantsCertificate;
  const course =
    named.length === 1
      ? named[0]
      : !named.length && !field.length && !browse && !unknownCourse
        ? previous
        : undefined;
  if (help)
    return {
      text: `Estamos en ${site.address}, ${site.city} Capital. Escribinos por WhatsApp al ${site.phoneDisplay} para confirmar los horarios de atención antes de venir.`,
      selected: course?.id,
      suggestions: course ? [times, fees, all] : explore,
    };
  if (!courses.length)
    return {
      text: 'No pude consultar el catálogo. Podés volver a intentar o consultar con secretaría por WhatsApp.',
      suggestions: [all],
    };
  if (
    /\b(ya (?:me )?(?:anote|inscribi|inscripto|estoy inscript[ao])|quiero pagar|medios de pago|como pago|ya pague|mi inscripcion|darme de baja)\b/.test(
      text,
    )
  )
    return {
      text: 'Consultá el estado de tu inscripción o de tus pagos directamente en el campus o con secretaría. No hace falta que dejes datos personales acá.',
      selected: course?.id,
      suggestions: [all, 'Contactar por WhatsApp'],
    };
  if (
    /\b(no (?:me )?quiero (?:anotar\w*|inscri\w*|preinscri\w*)|no me interesa|otra cosa|otras opciones)\b/.test(
      text,
    )
  )
    return {
      text: 'Podemos ver otras propuestas sin compromiso. ¿Qué área te interesa?',
      suggestions: [...interests, all],
    };
  if (unknownCourse)
    return choose(
      'No pude identificar ese curso en la oferta que tengo disponible. ¿Está en esta lista?',
      courses,
    );
  if (/\b(gracias|muchas gracias)\b/.test(text) && !ask && !named.length)
    return {
      text: '¡De nada! Si te queda alguna duda, acá estoy.',
      selected: course?.id,
      suggestions: course ? [times, fees, all] : explore,
    };
  if (wantsCertificate && !course) return { text: certificate, suggestions: explore };
  if (named.length > 1)
    return choose('Hay más de una propuesta relacionada. ¿Sobre cuál querés saber más?', named);
  if (!course || (!named.length && !ask)) {
    const list = field.length
      ? courses.filter((c) => field.includes(local.get(c.id)?.category || ''))
      : courses;
    if (filter.active) {
      // The generic campus modality often lists both modes. Only advertise
      // a specific mode when a corresponding group exists.
      const options = list.filter(filter.hasSlots);
      if (options.length)
        return {
          ...choose(
            'Estas propuestas coinciden con tu búsqueda. Elegí una para ver los horarios y consultá el cupo antes de anotarte.',
            options,
          ),
          mode: filter.mode,
        };
      return {
        text: 'No tengo horarios confirmados con ese filtro. Consultá por otras comisiones con secretaría o explorá el catálogo completo.',
        suggestions: [all, 'Contactar por WhatsApp'],
      };
    }
    if (field.length && list.length)
      return choose('Elegí el curso que más te interese y te cuento qué vas a aprender.', list);
    if (browse || text === 'oferta')
      return choose(
        'Elegí una propuesta para ver el contenido, los aranceles y los horarios.',
        courses,
        interests,
      );
    if (wantsEnrollment)
      return choose(
        '¿A qué curso te querés anotar? Primero elegí uno. Tus datos los completás en el campus.',
        courses,
        explore.slice(0, 2),
      );
    if (ask) return choose('La información cambia según el curso. ¿Cuál te interesa?', courses);
    if (
      /\b(hola|buenas|buenos dias|ayuda|orient\w*|recom\w*|no se|trabajo|salida laboral)\b/.test(
        text,
      ) ||
      !text
    )
      return {
        text: '¿Qué te gustaría aprender o en qué te imaginás trabajando? Elegí un área o contame qué te interesa.',
        suggestions: [...interests, all],
      };
    return {
      text: 'No pude identificar el curso. Probá con un nombre o algo que te guste hacer, como usar Excel, cuidar animales o arreglar celulares.',
      suggestions: explore,
    };
  }

  const info = local.get(course.id);
  const matchesRequestedTime = !filter.active || filter.hasSlots(course);
  const eligible = course.canEnroll === true && matchesRequestedTime;
  const answers: string[] = [];
  const duration = course.duration?.replace(/\.$/, '');
  if (wantsCertificate) answers.push(certificate);
  if (
    wantsPrice &&
    (!wantsCertificate || /\b(cuotas?|matricula|mensualidad|y (?:el )?precio)\b/.test(text))
  )
    answers.push(prices(course));
  if (/\b(becas?|descuentos?|promocion(?:es)?)\b/.test(text))
    answers.push('Consultá con secretaría si hay beneficios vigentes para esta comisión.');
  if (wantsLength)
    answers.push(
      course.duration
        ? `La duración publicada es de ${duration}.`
        : 'Consultá la duración con secretaría.',
    );
  if (wantsSchedule) {
    answers.push(filter.describe(course));
    if (eligible && filter.mode === 'virtual')
      answers.push('Para seguir en línea, seleccioná «Virtual» en el formulario del campus.');
  }
  if (wantsStart) answers.push('Secretaría confirma la fecha de inicio de cada grupo.');
  if (wantsEnrollment && !wantsCertificate && matchesRequestedTime)
    answers.push(
      eligible
        ? 'Abrí la preinscripción en el campus, elegí un horario y completá tus datos allí. Si está habilitado, podés pagar la matrícula. La solicitud queda sujeta a confirmación de secretaría.'
        : course.canEnroll === false
          ? 'La preinscripción en línea no está habilitada para este curso. Consultá la próxima apertura con secretaría.'
          : 'No pude comprobar si la inscripción está habilitada. Confirmalo con secretaría antes de anotarte.',
    );
  if (!answers.length || wantsContent || exact) {
    if (info && !wantsMode) answers.unshift(info.description);
    if (course.modality) answers.push(`Modalidad publicada — ${course.modality}.`);
    else if (wantsMode) answers.push('Consultá con secretaría qué modalidades están disponibles.');
    if (!wantsLength && !wantsMode && course.duration)
      answers.push(`Duración publicada — ${duration}.`);
    if (!answers.length || course.canEnroll === undefined)
      answers.push(
        'Por ahora no tengo los datos actualizados de cursado. Podés consultarlos con secretaría.',
      );
  }
  const suggestions = [
    !matchesRequestedTime && 'Ver otros horarios',
    !wantsPrice && fees,
    !wantsSchedule && times,
    !wantsLength && length,
    eligible && !wantsEnrollment && signup,
    !eligible && 'Contactar por WhatsApp',
    !wantsCertificate && '¿Hay certificado?',
    !wantsContent && topics,
    all,
  ]
    .filter((s): s is string => typeof s === 'string')
    .slice(0, 4);
  return {
    text: `${course.name}. ${answers.join('\n')}`,
    selected: course.id,
    enroll: eligible,
    suggestions,
  };
}

const certificate =
  'Para certificar se piden las cuotas abonadas, un 80% de asistencia y aprobar la evaluación final. Consultá con secretaría quién emite el certificado, su alcance y su costo para el curso que elijas.';
