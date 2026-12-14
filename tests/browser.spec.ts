import { test, expect, type Page, type Route } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';

const storageKey = 'tuCapacitacionCart';
const catalogEndpoint = 'https://campus.tucapacitacion.com/api/autogestion/catalogo';

test('visita 3D: banners, recorrido, continuidad del asesor y preinscripción por ID', async ({ page }) => {
  await page.route('**/api/visita-catalogo', route => route.fulfill({ json: { courses: [
    { id: 1107, name: 'Programación', canEnroll: true, monthlyAmount: 12345, consultSchedules: ['Virtual · Lunes 17:00 a 19:00'] },
    { id: 1089, name: 'Auxiliar en Farmacia', canEnroll: true, schedules: ['Presencial · Jueves 08:00 a 10:00'] },
  ] } }));
  await visit(page, '/');
  await page.getByRole('link', { name: 'Visitá nuestro local' }).click();
  await expect(page).toHaveURL(/\/visita\/$/);
  await expect(page.locator('#stick')).toBeVisible({timeout:15000});
  await expect(page.locator('#where')).toHaveText('Pasillo');
  const simulationNote = page.locator('#simulation-note');
  await expect(simulationNote).toBeVisible();
  await expect(simulationNote).toContainText('Visita virtual en construcción');
  await expect(simulationNote).toContainText('Lo que ves es una simulación.');
  await expect(simulationNote).toContainText('El local puede verse distinto según el día y la actividad.');
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(v => v.id)).toEqual([]);
  await page.getByRole('button',{name:'Entrar · Secretaría'}).click();
  await expect(page.locator('#where')).toHaveText('Secretaría');
  await page.locator('.hotspot[aria-label="Cursos presenciales"]').click();
  await expect(page.locator('.choices button')).toHaveText(['Auxiliar en Farmacia']);
  await page.keyboard.press('Escape');
  await page.locator('.hotspot[aria-label="Cursos virtuales"]').click();
  await page.locator('.choices button').filter({hasText:'Programación'}).click();
  await expect(page.locator('#log')).toContainText('Lunes 17:00 a 19:00');
  await expect(page.locator('#log')).toContainText('seleccioná «Virtual»');
  await page.locator('#close-chat').click();
  for (const [name, activity] of [
    ['Aula 1', 'Clases teóricas'],
    ['Aula 2', 'Informática'],
    ['Aula 3', 'Taller técnico'],
    ['Aula 4', 'Aula estándar'],
    ['Baño', ''],
    ['Secretaría', ''],
  ]) {
    await page.locator('nav').getByRole('button', {name,exact:true}).click();
    await expect(page.locator('#where')).toHaveText(name);
    await expect(page.locator('#activity')).toHaveText(activity);
    await expect(simulationNote).toBeVisible();
  }
  await page.locator('#plan-btn').click();
  const passage = page.locator('#plan').getByRole('button',{name:'Pasillo'});
  await expect(page.locator('#plan [data-room="4"]')).toContainText('Aula estándar');
  await expect(page.locator('#plan')).not.toContainText('Barbería');
  const hall = await passage.boundingBox();
  for (let i = 0; i <= 5; i++) {
    const room = await page.locator('#plan [data-room="' + i + '"]').boundingBox();
    expect(room!.x).toBeGreaterThan(hall!.x + hall!.width);
  }
  await passage.click();
  await expect(page.locator('#where')).toHaveText('Pasillo');
  await expect(page.locator('#activity')).toBeHidden();
  await page.locator('#plan-btn').click();
  await page.locator('#plan').getByRole('button',{name:'Entrada'}).click();
  await expect(page.locator('#activity')).toHaveText('Entrada');
  await expect(page.getByRole('button',{name:'Entrar · Secretaría'})).toBeVisible();
  await page.locator('#plan-btn').click();
  await page.locator('#plan').getByRole('button',{name:'Aula 3'}).click();
  await expect(page.locator('#where')).toHaveText('Aula 3');
  await page.locator('#ask').click();
  await page.locator('#question').fill('¿Cuánto cuesta?');
  await page.locator('#question').press('Enter');
  await expect(page.locator('#log')).toContainText('12.345');
  await expect(page.locator('#log .enroll')).toHaveAttribute('href','https://campus.tucapacitacion.com/?autogestion=true&origen=web&curso=1107');
});

test('visita móvil sin WebGL ni catálogo: se puede ver cada sala y consultar con secretaría', async ({page}) => {
  await page.setViewportSize({width:360,height:730});
  await page.route('**/api/visita-catalogo',route=>route.fulfill({status:503,body:'{}'}));
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{
      value(this: HTMLCanvasElement, type:string,options:unknown){
        return type==='webgl2'?null:Reflect.apply(original,this,[type,options]);
      },
    });
  });
  await page.goto('/visita/');
  await expect(page.locator('#still')).toBeVisible();
  await expect(page.locator('#where')).toHaveText('Pasillo');
  await expect(page.locator('#still')).toHaveAttribute('src', '/visita-3d/sala-6.webp');
  await page.locator('#still').evaluate((img: HTMLImageElement) => img.decode());
  await page.locator('#plan-btn').click();
  await page.locator('#plan').getByRole('button',{name:'Pasillo'}).click();
  await expect(page.locator('#still')).toHaveAttribute('src', '/visita-3d/sala-7.webp');
  await page.locator('#still').evaluate((img: HTMLImageElement) => img.decode());
  const simulationNote = page.locator('#simulation-note');
  await expect(simulationNote).toBeVisible();
  await expect(simulationNote).toContainText('Visita virtual en construcción');
  await expect(simulationNote).toContainText('Lo que ves es una simulación.');
  await expect(simulationNote).toBeInViewport({ ratio: 0.99 });
  for (let i=0;i<6;i++){
    await page.locator('nav button').nth(i).click();
    await expect(page.locator('#still')).toHaveAttribute('src','/visita-3d/sala-'+i+'.webp');
    await page.locator('#still').evaluate((img:HTMLImageElement)=>img.decode());
    await expect(simulationNote).toBeVisible();
  }
  await page.locator('#ask').click();
  await page.locator('#question').fill('Quiero inscribirme en farmacia');
  await page.locator('#question').press('Enter');
  await expect(page.locator('#log')).toContainText('sin conexión');
  await expect(page.locator('#log .enroll')).toHaveCount(0);
  await expect(page.locator('#human')).toHaveAttribute('href',/^https:\/\/wa\.me\//);
});

test('preinscripción: datos del campus y enlace exacto en móvil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(catalogEndpoint, route => route.fulfill({ json: { courses: [{ id: 1107, name: 'Programación', duration: '4 meses', registrationAmount: 2000, commissions: [{ availability: 'available', slots: [{ day: 'Lunes', start: '18:00', end: '20:00' }] }] }] } }));
  await visit(page, '/cursos/programacion/');
  const panel = page.locator('[data-campus-course]');
  await expect(panel).toContainText('Información actualizada');
  await expect(panel).toContainText('Lunes 18:00 a 20:00');
  await expect(panel).toContainText('2.000');
  await expect(panel.getByRole('link')).toHaveAttribute('href', 'https://campus.tucapacitacion.com/?autogestion=true&origen=web&curso=1107');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/enrollment-mobile.png', fullPage: true });
});
test('preinscripción: caída del catálogo conserva consulta y acceso al campus', async ({ page }) => {
  await page.route(catalogEndpoint, route => route.fulfill({ status: 503, body: '{}' }));
  await visit(page, '/cursos/programacion/');
  await expect(page.locator('[data-enrollment-status]')).toContainText('No pudimos consultar');
  await expect(page.locator('[data-enrollment-link]')).toHaveAttribute('href', /curso=1107/);
  await expect(page.getByRole('link', { name: 'Consultar este curso', exact: true })).toBeVisible();
});
test('preinscripción: matrícula cero y curso retirado no inventan disponibilidad', async ({ page }) => {
  await page.route(catalogEndpoint, route => route.fulfill({ json: { courses: [{ id: 1107, registrationAmount: 0, commissions: [] }] } }));
  await visit(page, '/cursos/programacion/');
  await expect(page.locator('[data-campus-course]')).toContainText('Sin cargo de matrícula');
  await expect(page.locator('[data-campus-course]')).toContainText('grupo en formación');
  await page.route(catalogEndpoint, route => route.fulfill({ json: { courses: [] } }));
  await page.reload();
  await expect(page.locator('[data-enrollment-link]')).toHaveText('Ver cursos disponibles');
  await expect(page.locator('[data-enrollment-link]')).not.toHaveAttribute('href', /curso=/);
});
const runtimeErrors = new WeakMap<Page, string[]>();
const whatsappMock =
  '<!doctype html><html lang="es"><head><title>WhatsApp simulado</title></head><body><p>Borrador interceptado: no se envió ningún mensaje.</p></body></html>';

async function fulfillWhatsApp(route: Route) {
  await route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: whatsappMock });
}

async function visit(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-enhanced', 'true');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
}

test.beforeEach(async ({ page, context }) => {
  const errors: string[] = [];
  runtimeErrors.set(page, errors);
  page.on('pageerror', (error) => errors.push(error.message));
  // The context handler also intercepts the initial request of a new popup.
  // No test sends data to WhatsApp, Maps, analytics, or any external server.
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return route.continue();
    if (url.hostname === 'wa.me') return fulfillWhatsApp(route);
    return route.abort('blockedbyclient');
  });
});

test.afterEach(async ({ page }) => {
  expect(
    runtimeErrors.get(page) || [],
    'La página no debe producir errores de JavaScript.',
  ).toEqual([]);
});

test('el catálogo encuentra Programación al buscar sin acento desde la URL', async ({ page }) => {
  await visit(page, '/cursos/?q=programacion');
  await expect(page.getByRole('searchbox', { name: 'Buscá tu próximo curso' })).toHaveValue(
    'programacion',
  );
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(
    page.getByRole('heading', { level: 3, name: 'Programación', exact: true }),
  ).toBeVisible();
  await expect(page.locator('#course-result-count')).toHaveText('1 curso encontrado de 20');
  await page.getByRole('searchbox', { name: 'Buscá tu próximo curso' }).fill('PROGRAMACIÓN');
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(
    page.getByRole('heading', { level: 3, name: 'Programación', exact: true }),
  ).toBeVisible();
});

test('el filtro por área conserva los resultados al recargar', async ({ page }) => {
  await visit(page, '/cursos/');
  await page.getByLabel('Área de formación').selectOption('Técnica');
  await expect(page.getByRole('article')).toHaveCount(3);
  for (const name of ['Reparación de Celulares', 'Técnico en Refrigeración', 'Electricidad']) {
    await expect(page.getByRole('heading', { level: 3, name, exact: true })).toBeVisible();
  }
  await expect(
    page.getByRole('heading', { level: 3, name: 'Programación', exact: true }),
  ).toBeHidden();
  expect(new URL(page.url()).searchParams.get('area')).toBe('Técnica');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByLabel('Área de formación')).toHaveValue('Técnica');
  await expect(page.getByRole('article')).toHaveCount(3);
});

test('una búsqueda sin coincidencias se puede limpiar y recuperar todo el catálogo', async ({
  page,
}) => {
  await visit(page, '/cursos/');
  await page
    .getByRole('searchbox', { name: 'Buscá tu próximo curso' })
    .fill('zzsincoincidenciaszz');
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Probemos por otro camino.' })).toBeVisible();
  await expect(page.locator('#course-result-count')).toHaveText('0 cursos encontrados de 20');
  await page.getByRole('button', { name: 'Ver todos los cursos' }).click();
  await expect(page.getByRole('article')).toHaveCount(20);
  await expect(page.getByRole('searchbox', { name: 'Buscá tu próximo curso' })).toHaveValue('');
  await expect(page.getByRole('searchbox', { name: 'Buscá tu próximo curso' })).toBeFocused();
  expect(new URL(page.url()).searchParams.has('q')).toBe(false);
  await page.getByLabel('Área de formación').selectOption('Salud');
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page.getByLabel('Área de formación')).toHaveValue('');
  await expect(page.getByRole('article')).toHaveCount(20);
});

test('guardar un curso persiste entre páginas y recargas; el diálogo permite quitarlo y cerrar con Escape', async ({
  page,
}) => {
  await visit(page, '/cursos/?q=programacion');
  await page.getByRole('button', { name: 'Guardar Programación', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Quitar Programación', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Programación', exact: true }).click();
  await expect(page).toHaveURL(/\/cursos\/programacion\/$/);
  await expect(
    page.getByRole('button', { name: 'Quitar de mis guardados: Programación', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(
    page.getByRole('button', { name: 'Quitar de mis guardados: Programación', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  const trigger = page.getByRole('button', { name: /Ver mis cursos guardados/ });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Tus cursos guardados' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Programación', exact: true })).toHaveAttribute(
    'href',
    '/cursos/programacion/',
  );
  const draft = await dialog
    .getByRole('link', { name: 'Consultar por WhatsApp' })
    .getAttribute('href');
  expect(new URL(draft!).searchParams.get('text')).toContain('Programación');
  await dialog.getByRole('button', { name: 'Quitar Programación', exact: true }).click();
  await expect(dialog.getByText(/Todavía no guardaste cursos/)).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Consultar por WhatsApp' })).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(
    page.getByRole('button', { name: 'Guardar este curso: Programación', exact: true }),
  ).toHaveAttribute('aria-pressed', 'false');
  expect(
    await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), storageKey),
  ).toEqual([]);
});

test('recupera la selección del carrito anterior sin conservar un precio obsoleto', async ({
  page,
}) => {
  await visit(page, '/');
  await page.evaluate(
    (key) => localStorage.setItem(key, JSON.stringify([{ name: 'Programación', price: 45000 }])),
    storageKey,
  );
  await visit(page, '/cursos/');
  await expect(
    page.getByRole('button', { name: 'Quitar Programación', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page
    .getByRole('button', { name: 'Guardar Secretario Administrativo', exact: true })
    .click();
  const persisted = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) || '[]'),
    storageKey,
  );
  expect(persisted).toEqual(
    expect.arrayContaining([
      { name: 'Programación', slug: 'programacion' },
      { name: 'Secretario Administrativo', slug: 'secretario-administrativo' },
    ]),
  );
  expect(persisted).toHaveLength(2);
  await page.getByRole('button', { name: /Ver mis cursos guardados/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Tus cursos guardados' });
  await expect(dialog.getByRole('link', { name: 'Programación', exact: true })).toBeVisible();
  await expect(dialog).not.toContainText('45000');
});

test('un JSON corrupto en el carrito no bloquea búsqueda ni guardado', async ({ page }) => {
  await visit(page, '/');
  await page.evaluate((key) => localStorage.setItem(key, '{json-invalido'), storageKey);
  await visit(page, '/cursos/?q=programacion');
  await expect(
    page.getByRole('heading', { level: 3, name: 'Programación', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Guardar Programación', exact: true }).click();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(
    page.getByRole('button', { name: 'Quitar Programación', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /Ver mis cursos guardados/ }).click();
  await expect(
    page.getByRole('dialog').getByRole('link', { name: 'Programación', exact: true }),
  ).toBeVisible();
});

test('contacto valida los datos y prepara el borrador sin enviar mensajes', async ({
  page,
  context,
}) => {
  await page.route('https://wa.me/**', fulfillWhatsApp);
  await visit(page, '/contacto/');
  const submit = page.getByRole('button', { name: 'Continuar en WhatsApp' });
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByLabel('Nombre completo *', { exact: true })).toBeFocused();
  await expect(page.locator('#contact-status')).toBeHidden();
  expect(context.pages()).toHaveLength(1);
  await page.getByLabel('Nombre completo *', { exact: true }).fill('Ana Prueba');
  await page.getByLabel('Correo electrónico *', { exact: true }).fill('correo-invalido');
  await page.getByLabel('Área de interés *', { exact: true }).selectOption('Informática');
  await page
    .getByLabel('Tu consulta *', { exact: true })
    .fill('Quiero conocer el programa del curso. Prueba local.');
  await submit.click();
  await expect(page.getByLabel('Correo electrónico *', { exact: true })).toBeFocused();
  await expect(page.locator('#contact-status')).toBeHidden();
  expect(context.pages()).toHaveLength(1);
  await page.getByLabel('Correo electrónico *', { exact: true }).fill('prueba@example.com');
  const popupPromise = context.waitForEvent('page');
  await submit.click();
  const popup = await popupPromise;
  await popup.waitForLoadState('domcontentloaded');
  await expect(popup.getByText('Borrador interceptado: no se envió ningún mensaje.')).toBeVisible();
  const draftUrl = new URL(popup.url());
  expect(draftUrl.hostname).toBe('wa.me');
  expect(draftUrl.pathname).toBe('/5493855140883');
  expect(draftUrl.searchParams.get('text')).toContain('Ana Prueba');
  expect(draftUrl.searchParams.get('text')).toContain('prueba@example.com');
  expect(draftUrl.searchParams.get('text')).toContain('Informática');
  await expect(page.locator('#contact-status')).toContainText('Tu consulta está preparada.');
  await expect(page.getByRole('link', { name: 'Abrir el mensaje en WhatsApp' })).toHaveAttribute(
    'href',
    popup.url(),
  );
  await expect(page.getByLabel('Tu consulta *', { exact: true })).toHaveValue(
    'Quiero conocer el programa del curso. Prueba local.',
  );
  await popup.close();
});

test('postulación valida los campos y conserva la presentación en el enlace alternativo', async ({
  page,
  context,
}) => {
  await page.route('https://wa.me/**', fulfillWhatsApp);
  await visit(page, '/trabaja-con-nosotros/');
  const submit = page.getByRole('button', { name: 'Preparar mi postulación' });
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByLabel('Nombre completo *', { exact: true })).toBeFocused();
  await expect(page.locator('#job-status')).toBeHidden();
  expect(context.pages()).toHaveLength(1);
  await page.getByLabel('Nombre completo *', { exact: true }).fill('Alex Prueba');
  await page
    .getByLabel('Puesto o área de interés *', { exact: true })
    .fill('Docente de Informática');
  await page
    .getByLabel('Breve presentación *', { exact: true })
    .fill('Presentación de prueba local para verificar el formulario.');
  const popupPromise = context.waitForEvent('page');
  await submit.click();
  const popup = await popupPromise;
  await popup.waitForLoadState('domcontentloaded');
  await expect(popup.getByText('Borrador interceptado: no se envió ningún mensaje.')).toBeVisible();
  const draftUrl = new URL(popup.url());
  expect(draftUrl.hostname).toBe('wa.me');
  expect(draftUrl.pathname).toBe('/5493855140883');
  expect(draftUrl.searchParams.get('text')).toContain('Alex Prueba');
  expect(draftUrl.searchParams.get('text')).toContain('Docente de Informática');
  expect(draftUrl.searchParams.get('text')).toContain('Presentación de prueba local');
  await expect(page.locator('#job-status')).toContainText('Tu presentación está preparada.');
  await expect(
    page.getByRole('link', { name: 'Abrir mi presentación en WhatsApp' }),
  ).toHaveAttribute('href', popup.url());
  await popup.close();
});

for (const width of [375, 768]) {
  for (const path of ['/', '/cursos/', '/cursos/programacion/', '/contacto/']) {
    test(`sin desbordamiento horizontal a ${width}px: ${path}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await visit(page, path);
      await page.evaluate(() => document.fonts.ready);
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }));
      expect(dimensions.document, JSON.stringify(dimensions)).toBeLessThanOrEqual(
        dimensions.viewport + 1,
      );
      expect(dimensions.body, JSON.stringify(dimensions)).toBeLessThanOrEqual(
        dimensions.viewport + 1,
      );
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });
  }
}

test('el menú móvil se puede abrir, recorrer y cerrar con teclado', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await visit(page, '/');
  const toggle = page.getByLabel('Abrir menú de navegación');
  const navigation = page.getByRole('navigation', { name: 'Navegación móvil' });
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(navigation).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(
    navigation.getByRole('link', { name: 'Nuestros cursos', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(navigation).toBeHidden();
  await expect(toggle).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/cursos\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('las preguntas frecuentes se abren y cierran con teclado', async ({ page }) => {
  await visit(page, '/');
  const question = page
    .locator('summary')
    .filter({ hasText: '¿Cómo puedo inscribirme en un curso?' });
  const answer = page.getByText('Elegí el curso y tocá Preinscribirme.', {
    exact: false,
  });
  await expect(answer).toBeHidden();
  await question.focus();
  await page.keyboard.press('Enter');
  await expect(answer).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(answer).toBeHidden();
});

test('la galería amplía las imágenes ilustrativas y devuelve el foco al cerrar', async ({
  page,
}) => {
  await visit(page, '/galeria/');
  await expect(
    page.getByText(/no muestran las instalaciones, docentes ni estudiantes/),
  ).toBeVisible();
  const opener = page.getByRole('link', { name: 'Ampliar imagen ilustrativa: Formación en salud' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Formación en salud · Imagen ilustrativa' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('img')).toHaveAttribute(
    'alt',
    'Imagen ilustrativa del área de farmacia',
  );
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

const accessibilityRoutes = [
  ['inicio', '/'],
  ['catálogo', '/cursos/'],
  ['curso', '/cursos/programacion/'],
  ['área', '/areas/salud/'],
  ['contacto', '/contacto/'],
  ['instituto', '/instituto/'],
  ['sede', '/sedes/'],
  ['galería', '/galeria/'],
  ['términos', '/terminos-y-condiciones/'],
  ['trabajo', '/trabaja-con-nosotros/'],
] as const;

for (const [name, path] of accessibilityRoutes) {
  test(`accesibilidad WCAG A/AA: ${name}`, async ({ page }, testInfo) => {
    await visit(page, path);
    await page.evaluate(() => document.fonts.ready);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const violations = results.violations.map(({ id, impact, description, nodes }) => ({
      id,
      impact,
      description,
      nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    }));
    await testInfo.attach(`axe-${name}.json`, {
      body: JSON.stringify(results.violations, null, 2),
      contentType: 'application/json',
    });
    expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
  });
}

async function capture(page: Page, path: string, file: string, foldFile?: string) {
  await visit(page, path);
  await page.evaluate(() => document.fonts.ready);
  // Scroll through lazy images so the full-page reference contains real assets.
  for (const picture of await page.locator('img').all()) {
    if (await picture.isVisible()) await picture.scrollIntoViewIfNeeded();
  }
  await expect
    .poll(() =>
      page.locator('img').evaluateAll((images) =>
        images.every((element) => {
          const image = element as HTMLImageElement;
          return image.complete && image.naturalWidth > 0;
        }),
      ),
    )
    .toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
  if (foldFile) await page.screenshot({ path: foldFile, fullPage: false, animations: 'disabled' });
}

test('capturas completas de inicio desktop, móvil y catálogo', async ({ page }) => {
  test.setTimeout(90_000);
  await mkdir('artifacts', { recursive: true });
  await capture(page, '/', 'artifacts/desktop-home.png', 'artifacts/desktop-fold.png');
  await page.setViewportSize({ width: 375, height: 900 });
  await capture(page, '/', 'artifacts/mobile-home.png', 'artifacts/mobile-fold.png');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await capture(page, '/cursos/', 'artifacts/desktop-catalog.png');
});

test('las animaciones se pueden pausar y la elección persiste', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, '/');
  const home = page.locator('.human-home');
  await expect(home).toHaveAttribute('data-motion', 'running');
  await page.getByRole('button', { name: 'Pausar animaciones' }).click();
  await expect(home).toHaveAttribute('data-motion', 'paused');
  await expect
    .poll(() =>
      home.evaluate((el) => el.getAnimations({ subtree: true }).filter((animation) => animation.playState === 'running').length),
    )
    .toBe(0);
  await page.reload();
  await expect(home).toHaveAttribute('data-motion', 'paused');
  await page.getByRole('button', { name: 'Activar animaciones' }).click();
  await expect(home).toHaveAttribute('data-motion', 'running');
});

test('la escena 3D se mueve, se congela al pausar y vuelve a animarse', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, '/');
  const canvas = page.locator('.model canvas');
  const available = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  test.skip(!available, 'Este navegador no ofrece WebGL 2.');
  await expect(canvas).toBeVisible();
  await expect(page.locator('.scene-poster')).toBeHidden();
  await page.getByRole('button', { name: 'Pausar animaciones' }).click();
  // Compare only the model, excluding the button hover state and the animated background.
  const bounds = (await canvas.boundingBox())!;
  const photo = () => page.screenshot({ clip: {
    x: Math.round(bounds.x + bounds.width / 2 - 90),
    y: Math.round(bounds.y + bounds.height / 2 - 90),
    width: 180,
    height: 180,
  } });
  const still = await photo();
  await page.mouse.move(1250, 240);
  expect((await photo()).equals(still)).toBe(true);
  await page.getByRole('button', { name: 'Activar animaciones' }).click();
  await expect.poll(async () => (await photo()).equals(still)).toBe(false);
});

test('el contacto flotante deja accesibles la pausa y el menú apaisado', async ({ page }) => {
  await page.setViewportSize({width:390, height:740});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await visit(page, '/');
  await page.getByRole('button', { name: 'Pausar animaciones' }).click();
  await expect(page.locator('.human-home')).toHaveAttribute('data-motion','paused');
  await page.setViewportSize({width:844, height:390});
  await page.locator('.mobile-menu summary').click();
  await page.locator('.mobile-menu a[href="/#preguntas-frecuentes"]').click();
  await expect(page).toHaveURL(/#preguntas-frecuentes$/);
});

test('sin WebGL queda el render estático y se puede acceder al campus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, options: unknown) {
        return type === 'webgl2' ? null : Reflect.apply(getContext, this, [type, options]);
      },
    });
  });
  await visit(page, '/');
  const poster = page.locator('.scene-poster');
  await poster.evaluate((img: HTMLImageElement) => img.decode());
  await expect(poster).toBeVisible();
  await expect(page.locator('.model canvas')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Ingresar al campus' })).toHaveAttribute(
    'href',
    'https://campus.tucapacitacion.com/portal',
  );
});

test('la preferencia de movimiento reducido detiene las animaciones', async ({ page }) => {
  await visit(page, '/');
  await expect(page.locator('.human-home')).toHaveAttribute('data-motion', 'paused');
  await expect(page.getByRole('button', { name: 'Movimiento reducido' })).toBeDisabled();
  await expect(page.locator('.model canvas')).toHaveCount(0);
  await expect(page.locator('.scene-poster')).toBeVisible();
  await expect
    .poll(() => page.locator('.human-home').evaluate((el) => el.getAnimations({ subtree: true }).filter((animation) => animation.playState === 'running').length))
    .toBe(0);
});

test('el contenido y los enlaces principales funcionan sin JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4322/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.course-card')).toHaveCount(4);
  await expect(page.locator('.b-motion')).toBeHidden();
  await expect(page.locator('.graduation-photo')).toHaveCount(6);
  await expect(page.locator('.graduation-album')).toHaveAttribute('href', 'https://drive.google.com/drive/folders/1PCrBPiSXaFV5Wm9Q2u647rmjchzCE2Gi');
  await page.locator('.h-hero .h-primary').click();
  await expect(page).toHaveURL(/\/cursos\/$/);
  await expect(page.locator('.course-card')).toHaveCount(20);
  await context.close();
});

test('la búsqueda de inicio lleva al catálogo filtrado', async ({ page }) => {
  await visit(page, '/');
  await page.getByRole('searchbox', { name: 'Buscá un curso', exact: true }).fill('programacion');
  await page.getByRole('button', { name: 'Buscar curso', exact: true }).click();
  await expect(page).toHaveURL(/\/cursos\/\?q=programacion/);
  await expect(page.locator('.course-card:visible')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Programación', exact: true })).toBeVisible();
});

test('las áreas de inicio muestran los cursos y permiten abrir su ficha', async ({ page }) => {
  await visit(page, '/');
  const technical = page
    .locator('.n-area-card')
    .filter({ has: page.locator('summary strong', { hasText: 'Técnica' }) });
  await technical.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(technical).toHaveAttribute('open', '');
  await expect(technical.getByRole('link', { name: 'Electricidad', exact: true })).toBeVisible();
  await technical.getByRole('link', { name: 'Electricidad', exact: true }).click();
  await expect(page).toHaveURL(/\/cursos\/electricidad\/$/);
});
