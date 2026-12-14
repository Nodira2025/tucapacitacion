import test from 'node:test';
import assert from 'node:assert/strict';
import catalog, { config } from '../netlify/functions/visita-catalogo.mjs';

const url = 'https://example.test/api/visita-catalogo';
const slot = { day: 'Lunes', start: '08:30', end: '10:30' };
const group = {
  name: 'A',
  started: false,
  canEnroll: true,
  availability: 'available',
  slots: [slot],
};
const course = { id: 1, name: 'Curso de prueba', priceLabel: 'Cuota mensual', priceAmount: 123.45 };

test('la ruta solo lee el catálogo fijo y no reenvía credenciales del visitante', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ courses: [course] }),
  );
  assert.equal(config.path, '/api/visita-catalogo');
  const blocked = await catalog(new Request(url, { method: 'POST' }));
  assert.equal(blocked.status, 405);
  assert.equal(blocked.headers.get('Allow'), 'GET');
  assert.equal(fetch.mock.callCount(), 0);

  const request = new Request(url + '?url=https://example.invalid/', {
    headers: { Authorization: 'Bearer test', Cookie: 'test=1' },
  });
  const response = await catalog(request);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('Netlify-CDN-Cache-Control'), /s-maxage=60\b/);
  const [endpoint, options] = fetch.mock.calls[0].arguments;
  assert.equal(endpoint, 'https://campus.tucapacitacion.com/api/enrollment/catalog');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.redirect, 'error');
  assert.ok(options.signal instanceof AbortSignal);
  assert.deepEqual(options.headers, { Accept: 'application/json' });
});

test('separa turnos disponibles, a confirmar e iniciados sin exponer datos internos', async (t) => {
  const commissions = [
    group,
    { ...group, name: 'B' },
    { ...group, name: 'C-AV', availability: 'consult' },
    { ...group, started: true, studentCount: 10, remainingInstallments: 3 },
  ];
  const item = {
    ...course,
    commissions,
    registrationAmount: null,
    duration: '1 mes',
    token: 'test',
  };
  t.mock.method(globalThis, 'fetch', async () => Response.json({ courses: [item] }));
  const response = await catalog(new Request(url));
  assert.deepEqual(await response.json(), {
    courses: [
      {
        id: 1,
        name: course.name,
        duration: '1 mes',
        monthlyAmount: 123.45,
        canEnroll: true,
        schedules: ['Presencial · Lunes 08:30 a 10:30'],
        consultSchedules: ['Virtual · Lunes 08:30 a 10:30'],
        startedSchedules: ['Presencial · Lunes 08:30 a 10:30'],
      },
    ],
  });
});

test('descarta datos inválidos y no convierte el precio total en cuota', async (t) => {
  const commissions = [
    { ...group, canEnroll: false },
    { ...group, state: 'cerrada' },
    { ...group, availability: 'full' },
    { ...group, slots: [slot, { ...slot, start: '25:00' }] },
    { ...group, slots: [{ ...slot, day: '<script>' }] },
  ];
  const courses = [
    { ...course, name: '<img>' },
    { ...course, commissions, registrationAmount: -1, modality: 'Texto\ninválido' },
    { ...course, id: 2, commissions: [group], priceLabel: 'Precio total', registrationAmount: 0 },
  ];
  t.mock.method(globalThis, 'fetch', async () => Response.json({ courses }));
  const { courses: items } = await (await catalog(new Request(url))).json();
  assert.equal(items.length, 2);
  assert.equal(items[0].modality, undefined);
  assert.equal(items[0].registrationAmount, undefined);
  assert.deepEqual(items[0].schedules, []);
  assert.equal(items[1].registrationAmount, 0);
  assert.equal(items[1].monthlyAmount, undefined);
  assert.ok(items.every((item) => item.canEnroll === false));
});

test('un catálogo ambiguo o inaccesible devuelve un error sin detalles privados ni caché', async (t) => {
  let result;
  t.mock.method(globalThis, 'fetch', async () => {
    if (result instanceof Error) throw result;
    return result;
  });
  for (result of [
    Response.json({ courses: [] }),
    Response.json({ courses: [course, course] }),
    Response.json({ courses: [course] }, { status: 502 }),
    new Response('privado'),
    new Error('privado'),
  ]) {
    const response = await catalog(new Request(url));
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const { error } = await response.json();
    assert.match(error, /catálogo/);
    assert.doesNotMatch(error, /privado/);
  }
});
