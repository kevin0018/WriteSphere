import { expect, test } from '@playwright/test';
import { origin } from './local-app.mjs';

test.use({
  launchOptions: async ({ launchOptions }, use) => use({
    ...launchOptions,
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: [...(launchOptions.args ?? []), '--disable-features=OverlayScrollbar'],
  }),
});

const titles = [
  'La hora de las barcas', 'Correo de ultramar', 'Una casa para la lluvia', 'Cuaderno de bitácora',
  'Entre dos estaciones', 'El último tranvía', 'El inventario de la playa', 'Una última carta',
];
const items = titles.map((title, i) => ({
  id: 'work-' + i, title, authorId: 'writer-' + i, penName: 'Autor ' + i,
  genre: i === 0 ? 'POEM' : 'MICROFICTION', publishedAt: '2026-11-22T12:00:00Z',
  excerpt: i === 0 ? 'Al caer la tarde,\nlas barcas se acercan.' : 'La carta ' + i,
}));
const poem = { ...items[0], body: Array(24).fill(items[0].excerpt).join('\n\n') };
const story = { ...items[3], body: 'Hoy dibujé una costa de memoria.' };

async function mockReading(page) {
  const responses = new Map([
    ['/api/session', { penName: 'Luna', moderator: false }],
    ['/api/public/works', { items, next: null }],
    ['/api/bookshelf', []],
    ['/api/following', []],
    ['/api/likes', []],
    ['/api/reposts', { accountId: 'luna', works: [] }],
    ['/api/collections', []],
  ]);
  for (const work of [poem, story]) {
    responses.set('/api/public/works/' + work.id, work);
    responses.set('/api/public/works/' + work.id + '/comments', [{
      id: 'note-' + work.id, penName: 'Mar', authorId: 'mar',
      body: 'Comentario sobre ' + work.title, createdAt: work.publishedAt,
    }]);
    responses.set('/api/bookshelf/' + work.id, { saved: false });
    responses.set('/api/following/' + work.authorId, { active: false });
    responses.set('/api/likes/' + work.id, { active: false });
    responses.set('/api/reposts/' + work.id, { active: false });
  }
  await page.route(origin + '/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (!responses.has(path)) throw new Error('Missing fixture for ' + path);
    return route.fulfill({ json: responses.get(path) });
  });
  // Start on a client-rendered route so the server's transfer cache cannot supply real works.
  await page.goto(origin + '/estanteria');
}

async function navigationBounds(page) {
  return page.evaluate(() => {
    const bounds = node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    };
    const nav = document.querySelector('#primary-nav');
    return {
      masthead: bounds(document.querySelector('aside.masthead')),
      brand: bounds(document.querySelector('aside .brand')),
      nav: bounds(nav),
      theme: bounds(document.querySelector('aside .tone')),
      links: [...nav.querySelectorAll('a,button')].map(link => ({ href: link.getAttribute('href'), ...bounds(link) })),
    };
  });
}

test('only the reading pane scrolls and navigation stays fixed across works and routes', async ({ page }) => {
  await mockReading(page);
  const main = page.locator('main#contenido');
  const nav = page.locator('#primary-nav');
  const read = work => main.locator('.work-read-link[href="/obras/' + work.id + '"]');
  const emptyShelf = main.getByText('Tu estantería está vacía.');
  await expect(emptyShelf).toBeVisible();

  const sizes = [[320, 700], [390, 844], [768, 1024], [940, 768], [1280, 720], [1440, 940], [1920, 1080]];
  for (const [width, height] of sizes) {
    await test.step(width + 'px', async () => {
      await page.setViewportSize({ width, height });
      await nav.locator('a[href="/"]').click();
      await expect(read(poem)).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const initial = await navigationBounds(page);
      const checkShell = async (reading = false) => {
        expect(await page.evaluate(() => [scrollX, scrollY])).toEqual([0, 0]);
        if (reading && width <= 660) {
          await expect(nav).toBeHidden();
        } else {
          await expect(nav).toBeVisible();
          expect(await navigationBounds(page)).toEqual(initial);
        }
      };

      for (const work of [poem, story]) {
        await read(work).evaluate(link => link.scrollIntoView({ block: 'center' }));
        await checkShell();
        await read(work).click();
        await expect(main.locator('.work h1')).toHaveText([work.title]);
        await expect(main.locator('.work .body')).toHaveText([work.body]);
        await expect(main.locator('#comentarios .response p')).toHaveText(['Comentario sobre ' + work.title]);
        await expect(main).toHaveJSProperty('scrollTop', 0);
        await checkShell(true);
        if (work === poem) {
          const scrollbar = await main.evaluate(pane => {
            const style = getComputedStyle(pane);
            pane.scrollTop = 300;
            const borders = parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
            return pane.offsetWidth - pane.clientWidth - borders;
          });
          expect(scrollbar).toBeGreaterThan(0);
          await expect(main).toHaveJSProperty('scrollTop', 300);
          await checkShell(true);
        }
        await main.getByRole('link', { name: 'Volver a Portada' }).click();
        const card = main.locator('#obra-' + work.id);
        await expect(card).toBeFocused();
        await expect(card).toBeInViewport();
        await checkShell();
      }

      await nav.locator('a[href="/estanteria"]').click();
      await expect(emptyShelf).toBeVisible();
      await expect(main).toHaveJSProperty('scrollTop', 0);
      expect(await main.evaluate(pane => pane.scrollHeight === pane.clientHeight)).toBe(true);
      await checkShell();
      await nav.locator('a[href="/?buscar=1"]').click();
      await expect(main.locator('input[type="search"]')).toBeVisible();
      expect(await main.evaluate(pane => pane.scrollHeight > pane.clientHeight)).toBe(true);
      await checkShell();
      if (width > 660) {
        const theme = page.getByRole('switch', { name: 'Modo oscuro' });
        await theme.press('Space');
        await expect(theme).toBeChecked();
        await checkShell();
        await theme.press('Space');
        await expect(theme).not.toBeChecked();
        await checkShell();
      }
    });
  }
});

test('the original wordmark returns home at both navigation breakpoints', async ({ page }) => {
  await mockReading(page);
  await expect(page.getByText('Tu estantería está vacía.')).toBeVisible();
  const brand = page.getByRole('link', { name: 'WriteSphere', exact: true });
  for (const width of [320, 660, 661, 930, 931, 1440]) {
    await page.setViewportSize({ width, height: 768 });
    await expect(brand).toHaveCount(1);
    await expect(brand).toHaveAttribute('href', '/');
    await expect(brand).toHaveCSS('font-family', /DejaVu Serif/);
    const symbol = await brand.evaluate(link => {
      const icon = getComputedStyle(link, '::before');
      const area = link.getBoundingClientRect();
      return {
        image: icon.maskImage, height: parseFloat(icon.height),
        fits: area.right <= link.parentElement.getBoundingClientRect().right && area.width >= 44,
      };
    });
    expect(symbol.image).toContain('/tidal-sphere.svg');
    expect(symbol.height).toBeGreaterThan(0);
    expect(symbol.fits).toBe(true);
    await expect(brand.locator('.wordmark-accent')).toBeVisible({ visible: width <= 660 || width > 930 });
  }
  await brand.press('Enter');
  await expect(page).toHaveURL(origin + '/');
  await expect(page.locator('.work-read-link').first()).toBeVisible();
});
