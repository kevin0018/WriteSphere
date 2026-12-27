import { HttpParams } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router, RouterLink, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../app.routes';
import { WorkPage } from '../../../post/application/public-works';
import { Api } from '../../../shared/infrastructure/api';
import { FeedPage } from './feed-page';

describe('Portada search', () => {
  const page: WorkPage = {
    items: [{
      id: 'obra-1',
      authorId: 'autor-1',
      penName: 'Luna',
      genre: 'POEM',
      title: 'Canción del mar',
      excerpt: 'Un verso',
      publishedAt: '2026-11-22T12:00:00Z',
    }],
    next: { publishedAt: '2026-11-22T12:00:00Z', id: 'obra-1' },
  };
  const get = vi.fn<(path: string, params: HttpParams) => Promise<WorkPage>>();
  let router: Router;

  beforeEach(() => {
    get.mockReset().mockResolvedValue(page);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: Api, useValue: { get } },
      ],
    });
    router = TestBed.inject(Router);
  });

  it('preserves the filtered return anchor and published verse without loading private data', async () => {
    const work = { ...page.items[0], excerpt: 'Un verso\n\n  <i>Otro</i>' };
    get.mockResolvedValue({ items: [work], next: null });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/?genre=POEM&q=Luna', FeedPage);
    const el = harness.routeNativeElement!;
    const article = el.querySelector('#obra-obra-1')!;
    const origin = '/?genre=POEM&q=Luna#obra-obra-1';
    const links = harness.routeDebugElement!.queryAll(By.css('article a[href^="/obras/"]'));
    expect(links).toHaveLength(3);
    for (const link of links) expect(link.injector.get(RouterLink).state).toEqual({ fromList: origin });
    expect(article.querySelector('h2 a')?.getAttribute('href')).toBe('/obras/obra-1');
    expect(article.querySelector('.byline')?.getAttribute('href')).toBe('/autores/autor-1');
    expect(article.querySelector('time')?.getAttribute('datetime')).toBe(work.publishedAt);
    expect(article.querySelector('.verse')?.textContent).toBe(work.excerpt);
    expect(article.querySelector('.verse i')).toBeNull();
    expect(article.querySelector('a[href="/obras/obra-1#comentarios"]')).toBeTruthy();
    expect(article.querySelector('a.follow')?.getAttribute('href')).toBe('/entrar');
    await harness.navigateByUrl(origin, FeedPage);
    expect(get).toHaveBeenCalledOnce();
  });

  it('opens the search field from the main navigation without filtering the SSR request', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/?buscar=1', FeedPage);
    expect(document.activeElement).toBe(harness.routeNativeElement?.querySelector('input[type=search]'));
    expect(get.mock.lastCall?.[1].keys()).toEqual([]);
  });

  it('opens the card surface while leaving selections and modified clicks untouched', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/?genre=POEM', FeedPage);
    const sample = harness.routeNativeElement!.querySelector<HTMLElement>('.sample')!;
    const navigation = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const selection = document.getSelection()!;
    try {
      selection.selectAllChildren(sample);
      sample.click();
      expect(navigation).not.toHaveBeenCalled();
    } finally {
      selection.removeAllRanges();
    }
    sample.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    expect(navigation).not.toHaveBeenCalled();
    sample.click();
    expect(navigation).toHaveBeenCalledWith(['/obras', 'obra-1'], {
      state: { fromList: '/?genre=POEM#obra-obra-1' },
    });
  });

  it('preserves complete verses and indicates that a longer poem continues', async () => {
    const poem = 'Uno\nDos\nTres\n\nCuatro\nCinco\n\nSeis';
    get.mockResolvedValue({ items: [{ ...page.items[0], excerpt: poem }], next: null });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/', FeedPage);
    const article = harness.routeNativeElement!.querySelector('article')!;
    expect(article.querySelector('.verse')?.textContent).toBe('Uno\nDos\nTres\n\nCuatro\nCinco');
    expect(article.querySelector('.work-read-link')?.textContent).toContain('Leer más');
  });

  it('resolves a shareable search and keeps the term in filter and pagination links', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/?q=canci%C3%B3n&q=ignorada&genre=POEM&before=old&beforeId=old-id', FeedPage);
    const el = harness.routeNativeElement!;
    expect(get).toHaveBeenCalledWith('/public/works', expect.any(HttpParams));
    expect(get.mock.lastCall?.[1].get('q')).toBe('canción');
    expect(get.mock.lastCall?.[1].get('beforeId')).toBe('old-id');
    expect(el.querySelector<HTMLInputElement>('input[type=search]')?.value).toBe('canción');
    expect(el.textContent).toContain('Canción del mar');

    const link = (label: string) => {
      const href = [...el.querySelectorAll('a')].find((a) => a.textContent?.trim().startsWith(label)
        || a.getAttribute('aria-label') === label)
        ?.getAttribute('href');
      return router.parseUrl(href!).queryParams;
    };
    expect(link('Microrrelatos')).toEqual({ genre: 'MICROFICTION', q: 'canción' });
    expect(link('Limpiar búsqueda')).toEqual({ genre: 'POEM' });
    expect(link('Últimas publicaciones')).toEqual({ genre: 'POEM', q: 'canción' });
    expect(link('Obras anteriores')).toEqual({
      before: page.next!.publishedAt, beforeId: page.next!.id, genre: 'POEM', q: 'canción',
    });
  });

  it('trims form input, drops the old cursor, and preserves the active genre', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/?q=anterior&genre=POEM&before=old&beforeId=old-id', FeedPage);
    const el = harness.routeNativeElement!;
    el.querySelector<HTMLInputElement>('input[type=search]')!.value = '  Luna  ';
    const navigation = vi.spyOn(router, 'navigate');
    const event = new Event('submit', { bubbles: true, cancelable: true });
    el.querySelector('form')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    await navigation.mock.results[0].value;
    expect(router.parseUrl(router.url).queryParams).toEqual({ genre: 'POEM', q: 'Luna' });
    expect(get.mock.lastCall?.[1].get('q')).toBe('Luna');
  });

  it('distinguishes no search matches from an empty collection', async () => {
    get.mockResolvedValue({ items: [], next: null });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/?q=Luna', FeedPage);
    expect(harness.routeNativeElement?.textContent).toContain('No hay resultados para «Luna»');
    await harness.navigateByUrl('/', FeedPage);
    expect(harness.routeNativeElement?.textContent).toContain('Todavía no hay obras publicadas');
    expect(harness.routeNativeElement?.textContent).not.toContain('No hay resultados');
  });
});
