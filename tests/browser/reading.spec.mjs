import { expect, test } from '@playwright/test';
import { origin } from './local-app.mjs';

test('a keyboard reader can navigate long titles in the author index and use the mobile navigation', async ({ page }) => {
  const items = Array.from({ length: 12 }, (_, i) => ({
    id: 'item-' + i, penName: 'Luna', authorId: 'luna', genre: 'POEM',
    title: i === 1 ? 'Los trenes que atravesaban la estación al amanecer sin detenerse nunca para recoger a los viajeros' : 'Estación ' + i,
    excerpt: 'Un tren\n\n  a lo lejos', publishedAt: '2026-11-22T12:00:00Z',
  }));
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.route('**/api/public/works?genre=POEM', route => route.fulfill({ json: { items, next: null } }));
  await page.route('**/api/public/authors/luna', route => route.fulfill({
    json: { id: 'luna', penName: 'Luna', works: { items, next: null } },
  }));
  await page.route('**/api/public/authors/luna/reposts', route => route.fulfill({ json: [] }));
  await page.goto(origin + '/');
  await page.locator('app-feed-tools summary').press('Enter');
  await page.getByRole('link', { name: 'Poemas', exact: true }).click();
  await page.getByRole('link', { name: 'Luna', exact: true }).first().click();
  const index = page.getByRole('navigation', { name: 'Obras publicadas' });
  await page.getByRole('button', { name: 'Índice', exact: true }).click();
  const links = index.getByRole('link');
  await expect(links).toHaveCount(items.length);
  const longTitle = await links.nth(1).boundingBox();
  const next = await links.nth(2).boundingBox();
  expect(longTitle.y + longTitle.height).toBeLessThanOrEqual(next.y);
  expect(await links.nth(1).evaluate(link => link.scrollHeight <= link.clientHeight)).toBe(true);
  await links.first().focus();
  for (let i = 1; i < items.length; i++) {
    await page.keyboard.press('Tab');
    await expect(links.nth(i)).toBeFocused();
    await expect(links.nth(i)).toBeInViewport();
  }
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(origin + '/autores/luna#obra-item-11');
  await expect(page.locator('#obra-item-11')).toBeFocused();
  await expect(index).toBeHidden();
  await page.getByRole('button', { name: 'Índice', exact: true }).click();
  await expect(links.first()).toHaveAttribute('aria-current', 'location');
  await page.mouse.move(800, 450);
  await page.mouse.wheel(0, 10000);
  await expect(links.last()).toHaveAttribute('aria-current', 'location');

  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 320, height: 720 });
  await expect(index).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  await expect(nav.getByRole('link', { name: 'Inicio' })).toBeVisible();
  await nav.getByRole('link', { name: 'Buscar' }).press('Enter');
  await expect(page.getByRole('searchbox')).toBeFocused();
  await expect(nav).toBeInViewport();
});

const titles = [
  'La hora de las barcas', 'Correo de ultramar', 'Una casa para la lluvia', 'Cuaderno de bitácora',
  'Entre dos estaciones', 'El último tranvía', 'El inventario de la playa', 'Una última carta',
  'La estación', 'El regreso de los barcos', 'Las voces del río', 'Cerca del puerto',
];
const works = titles.map((title, i) => ({
  id: 'work-' + i, title, authorId: 'writer-' + i, penName: 'Autor ' + i,
  genre: 'MICROFICTION', excerpt: 'La carta ' + i, publishedAt: '2026-11-22T12:00:00Z',
}));

async function openFeed(page) {
  await page.route('**/api/public/works?genre=MICROFICTION', route => route.fulfill({ json: { items: works, next: null } }));
  await page.route('**/api/public/works/*/comments', route => route.fulfill({ json: [] }));
  await page.goto(origin + '/');
  await page.locator('app-feed-tools summary').click();
  await page.getByRole('link', { name: 'Microrrelatos', exact: true }).click();
  await expect(page).toHaveURL(origin + '/?genre=MICROFICTION');
  await page.evaluate(() => document.fonts.ready);
}

async function expectSelection(page, i) {
  await expect(page).toHaveURL(origin + '/?genre=MICROFICTION#obra-work-' + i);
  const target = page.locator('#obra-work-' + i);
  await expect(target).toBeFocused();
  await expect.poll(() => target.evaluate(article => Math.abs(
    article.getBoundingClientRect().top - document.querySelector('app-feed-tools').getBoundingClientRect().bottom - 8
  ))).toBeLessThan(2);
}

test('rapid feed changes preserve the last reading, its responses and browser history', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1280 });
  await openFeed(page);
  await page.route('**/api/public/works/work-*', route => {
    const i = Number(route.request().url().split('-').at(-1));
    return route.fulfill({ json: { ...works[i], body: 'Texto completo ' + i } });
  });
  const slowThread = Promise.withResolvers();
  const sent = Promise.withResolvers();
  const release = Promise.withResolvers();
  await page.route('**/api/public/works/work-*/comments', async route => {
    const id = route.request().url().split('/').at(-2);
    if (id === 'work-2') {
      slowThread.resolve();
      await release.promise;
    }
    await route.fulfill({ json: [{
      id: 'reply-' + id, authorId: 'ana', penName: 'Ana', body: 'Respuesta ' + id, createdAt: works[0].publishedAt,
    }] });
    if (id === 'work-2') sent.resolve();
  });
  const back = page.getByRole('link', { name: 'Volver a Portada' });
  const heading = page.locator('main h1');
  for (const i of [0, 1, 2, 3]) {
    await page.locator('#obra-work-' + i + ' .work-read-link').click();
    await expect(heading).toHaveText(titles[i]);
    if (i === 2) await slowThread.promise;
    if (i !== 3) await back.click();
  }
  release.resolve();
  await sent.promise;
  await expect(page.locator('#comentarios .response p')).toHaveText(['Respuesta work-3']);
  await expect(page.locator('.work .body')).toHaveText('Texto completo 3');
  await page.goBack();
  await expect(page).toHaveURL(origin + '/?genre=MICROFICTION#obra-work-2');
  await expect(page.locator('#obra-work-2')).toBeInViewport();
  await page.goForward();
  await expect(heading).toHaveText(titles[3]);
  await page.keyboard.press('Escape');
  await expectSelection(page, 3);
  await page.keyboard.press('Tab');
  await expect(page.locator('#obra-work-3 header a.byline')).toBeFocused();
});

test('the last reading wins when the previous response arrives late, then returns to the filtered list', async ({ page }) => {
  await openFeed(page);
  const previous = Promise.withResolvers();
  const release = Promise.withResolvers();
  const done = Promise.withResolvers();
  await page.route('**/api/public/works/work-*', async route => {
    const i = Number(route.request().url().split('-').at(-1));
    if (i === 2) {
      previous.resolve();
      await release.promise;
    }
    await route.fulfill({ json: { ...works[i], body: 'Texto completo ' + i } });
    if (i === 2) done.resolve();
  });
  const title = i => page.getByRole('link', { name: titles[i], exact: true });
  await title(2).click();
  await previous.promise;
  await title(3).click();
  const heading = page.getByRole('heading', { name: titles[3], level: 1, exact: true });
  try {
    await expect(heading).toBeVisible();
  } finally {
    release.resolve();
  }
  await done.promise;
  await expect(page).toHaveURL(origin + '/obras/work-3');
  await expect(heading).toBeVisible();
  await expect(page.getByRole('link', { name: works[3].penName, exact: true })).toBeVisible();
  await expect(page.getByText('Texto completo 3', { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  const reading = page.getByRole('navigation', { name: 'Lectura' });
  await page.getByRole('link', { name: 'Comentar', exact: true }).click();
  await expect(page.locator('#comentarios')).toBeFocused();
  await reading.getByRole('link', { name: 'Volver a Portada' }).click();
  await expectSelection(page, 3);
  await page.getByRole('link', { name: 'Leer obra: ' + titles[3], exact: true }).click();
  await expect(heading).toBeVisible();
  await reading.getByRole('link', { name: 'Volver a Portada' }).click();
  await expectSelection(page, 3);
});

test('returning to a private shelf waits for its cards to be rendered', async ({ page }) => {
  const shelf = Promise.withResolvers();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/session', route => route.fulfill({ json: { penName: 'Luna', moderator: false } }));
  await page.route('**/api/bookshelf', route => route.fulfill({ json: works }), { times: 1 });
  await page.route('**/api/public/works/work-3', route => route.fulfill({ json: { ...works[3], body: 'Texto completo' } }));
  await page.route('**/api/public/works/work-3/comments', route => route.fulfill({ json: [] }));
  await page.route('**/api/bookshelf/work-3', route => route.fulfill({ json: { saved: true } }));
  await page.route(/\/api\/(likes|reposts)\/work-3$/, route => route.fulfill({ json: { active: false } }));
  await page.route('**/api/following/writer-3', route => route.fulfill({ json: { active: false } }));
  await page.route('**/api/collections', route => route.fulfill({ json: [] }));
  await page.goto(origin + '/estanteria');
  await page.getByRole('link', { name: titles[3], exact: true }).click();
  await page.route('**/api/bookshelf', async route => {
    await shelf.promise;
    await route.fulfill({ json: works });
  });
  const reading = page.getByRole('navigation', { name: 'Lectura' });
  await reading.getByRole('link', { name: 'Volver a Estantería' }).click();
  try {
    await expect(page.getByText('Cargando tu estantería…')).toBeVisible();
  } finally {
    shelf.resolve();
  }
  await expect(page.locator('#obra-work-3')).toBeFocused();
  await expect(page.getByRole('link', { name: titles[3], exact: true })).toBeInViewport();
});
