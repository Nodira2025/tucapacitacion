import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Use Astro's existing TypeScript bundler without a server, network or disk build.
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../src/scripts/tour/advisor.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});
const { advise } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);

// Academic IDs correspond to the local descriptions. All offers and prices are synthetic.
const pharmacy = {
  id: 1089,
  name: 'Farmacia de prueba',
  duration: '6 meses',
  monthlyAmount: 12345,
  registrationAmount: 5678,
  canEnroll: true,
  schedules: ['Presencial · Lunes 18:00 a 20:00 / Jueves 14:00 a 16:00'],
  consultSchedules: ['Virtual · Miércoles 08:30 a 10:30'],
  startedSchedules: ['Presencial · Sábado 09:00 a 11:00'],
};
const programming = {
  id: 1107,
  name: 'Programación de prueba',
  monthlyAmount: 34567,
  registrationAmount: 0,
  canEnroll: true,
  schedules: ['Virtual · Jueves 20:00 a 22:00'],
};
const closed = {
  id: 1093,
  name: 'Agente Sanitario',
  canEnroll: false,
  consultSchedules: ['Presencial · Martes 12:00 a 14:00'],
};
const catalog = [programming, closed, pharmacy];
test('un rótulo genérico de modalidades no alcanza para ofrecer una comisión virtual', () => {
  const mixed = { ...closed, modality: 'Presencial y virtual, según comisión' };
  assert.deepEqual(advise('Cursos virtuales', [mixed, programming]).choices, [programming.id]);
});
const ask = (question, selected) => advise(question, catalog, selected);

test('filtra por área y modalidad y vuelve al catálogo sin arrastrar la selección', () => {
  assert.deepEqual(ask('Cursos presenciales', programming.id).choices, [closed.id, pharmacy.id]);
  assert.deepEqual(ask('Cursos virtuales').choices, [programming.id, pharmacy.id]);
  assert.deepEqual(ask('Salud').choices, [closed.id, pharmacy.id]);
  assert.deepEqual(ask('Cursos de salud a distancia').choices, [pharmacy.id]);
  const all = ask('Ver todos los cursos', pharmacy.id);
  assert.deepEqual(
    all.choices,
    catalog.map((c) => c.id),
  );
  assert.equal(all.selected, undefined);
  assert.ok(!all.enroll);
});

test('el ID vincula los contenidos aunque el nombre publicado sea diferente', () => {
  const reply = ask(pharmacy.name, programming.id);
  assert.equal(reply.selected, pharmacy.id);
  assert.match(reply.text, /medicamentos/i);
  assert.equal(ask('Me gustaría aprender a programar', reply.selected).selected, programming.id);
  const another = { id: 99999, name: 'Auxiliar en Farmacia' };
  const unrelated = advise(another.name, [another]);
  assert.equal(unrelated.selected, another.id);
  assert.doesNotMatch(unrelated.text, /medicamentos/i);
  assert.ok(!unrelated.enroll);
});

test('ante dos cursos o un nombre desconocido pide elegir antes de derivar al campus', () => {
  const both = ask('¿Farmacia o programación?', closed.id);
  assert.deepEqual(both.choices, [programming.id, pharmacy.id]);
  assert.ok(!both.enroll);
  const other = ask('¿Cuánto sale el curso de inglés?', pharmacy.id);
  assert.equal(other.selected, undefined);
  assert.doesNotMatch(other.text, /\$/);
});

test('distingue horarios publicados, a confirmar y grupos iniciados en el seguimiento', () => {
  const { selected } = ask('Me interesan los medicamentos');
  assert.equal(selected, pharmacy.id);
  const virtual = ask('¿Y en línea?', selected);
  assert.match(virtual.text, /confirmar.*Miércoles 08:30/i);
  assert.doesNotMatch(virtual.text, /Presencial/);
  const started = ask('¿Y los sábados?', selected);
  assert.match(started.text, /iniciados.*Sábado 09:00/i);
  assert.doesNotMatch(started.text, /meses|cuotas|alumnos|Lunes|Miércoles/i);
  assert.match(ask('Los jueves a la tarde', selected).text, /publicados.*Jueves 14:00/i);
  const noMatch = ask('Quiero inscribirme el jueves a la noche', selected);
  assert.equal(noMatch.selected, pharmacy.id);
  assert.ok(!noMatch.enroll);
  assert.doesNotMatch(noMatch.text, /14:00|18:00/);
});

test('diferencia cuota, matrícula y duración sin trasladar precios de otro curso', () => {
  const reply = ask('¿Cuánto cuesta y cuánto dura?', pharmacy.id);
  assert.match(reply.text, /cuota mensual.*12\.345/i);
  assert.match(reply.text, /matrícula.*5\.678/i);
  assert.match(reply.text, /6 meses/);
  assert.doesNotMatch(reply.text, /34\.567/);
  assert.match(ask('¿Y la matrícula?', programming.id).text, /sin cargo/i);
  const missing = ask('¿Cuánto cuesta?', closed.id);
  assert.match(missing.text, /confirmar|secretaría/i);
  assert.doesNotMatch(missing.text, /\$|sin cargo|gratis/i);
});

test('ofrece el campus solo para una selección habilitada', () => {
  const prompt = 'Quiero inscribirme';
  const start = ask(prompt);
  assert.deepEqual(
    start.choices,
    catalog.map((c) => c.id),
  );
  assert.ok(!start.enroll);
  const open = ask(prompt, programming.id);
  assert.equal(open.selected, programming.id);
  assert.equal(open.enroll, true);
  assert.match(open.text, /campus/i);
  assert.ok(!ask(prompt, closed.id).enroll);
  assert.ok(!ask(prompt, 99999).enroll);
});

test('sin conexión conserva la descripción y evita inventar importes, horarios y cupos', () => {
  const offline = catalog.map(({ id, name }) => ({ id, name }));
  assert.match(advise('Farmacia', offline).text, /medicamentos/i);
  for (const prompt of ['Preinscribirme', '¿Qué horarios hay?', '¿Cuánto sale la matrícula?']) {
    const reply = advise(prompt, offline, pharmacy.id);
    assert.equal(reply.selected, pharmacy.id);
    assert.ok(!reply.enroll);
    assert.doesNotMatch(reply.text, /\$|\d{2}:\d{2}|sin cargo|gratis/i);
  }
  assert.ok(!advise('Cursos virtuales', offline).choices);
  assert.ok(!advise('Quiero inscribirme', [], pharmacy.id).enroll);
});
