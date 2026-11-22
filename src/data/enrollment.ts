// Identidades comprobadas contra el catálogo público del campus. No se relacionan
// cursos por similitud de nombres: una ficha conserva su identificador académico.
export const campusCourseIds: Record<string, number> = {
  'secretario-administrativo': 1095,
  'cajero-comercial': 1097,
  'reparacion-de-celulares': 1100,
  'tecnico-en-refrigeracion': 1098,
  electricidad: 1099,
  'operador-de-pc': 1108,
  'diseno-grafico': 1106,
  programacion: 1107,
  'marketing-digital': 1105,
  'estetica-integral': 1101,
  'peluqueria-profesional': 1104,
  'barberia-y-peluqueria-masculina': 1103,
  'acompanante-terapeutico': 1094,
  'masajista-profesional': 1091,
  'lengua-de-senas': 1110,
  'auxiliar-en-veterinaria': 1109,
  'asistente-paramedico': 1090,
  'auxiliar-en-farmacia': 1089,
  'agente-sanitario': 1093,
  cosmetologia: 1102,
};

export function enrollmentUrl(slug?: string): string {
  const url = new URL('https://campus.tucapacitacion.com/');
  url.searchParams.set('autogestion', 'true');
  url.searchParams.set('origen', 'web');
  if (slug && campusCourseIds[slug]) url.searchParams.set('curso', String(campusCourseIds[slug]));
  return url.href;
}
