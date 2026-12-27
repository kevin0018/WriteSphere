import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api } from '../../../shared/infrastructure/api';
import { SessionState } from '../../../user/application/session';
import { WorkPageComponent } from './work-page';

const work = (id: string) => ({
  status: 200, value: {
    id, title: 'Poema ' + id, penName: 'Alba', authorId: 'alba', genre: 'POEM',
    publishedAt: '2026-03-16T10:00:00Z', body: 'Una ola\n\n  <i>Dos</i>',
  },
});
const reply = (body: string) => ({ id: 'one', penName: 'Vera', authorId: 'vera', body });

describe('Work reader', () => {
  const account = signal<{ penName: string | null }>({ penName: null });
  const get = vi.fn<(path: string) => Promise<unknown>>();
  const mutate = vi.fn();
  const status = (path: string) => path.endsWith('/comments') ? [] : { active: false, saved: false };

  beforeEach(() => {
    account.set({ penName: null });
    get.mockReset().mockImplementation(async path => status(path));
    mutate.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{
          path: 'obras/:id', component: WorkPageComponent,
          resolve: { result: (route: ActivatedRouteSnapshot) => work(route.paramMap.get('id')!) },
        }], withComponentInputBinding()),
        { provide: SessionState, useValue: { account } },
        { provide: Api, useValue: { get, mutate } },
      ],
    });
  });

  function setup() {
    const fixture = TestBed.createComponent(WorkPageComponent);
    const el: HTMLElement = fixture.nativeElement;
    const show = (id: string) => {
      fixture.componentRef.setInput('result', work(id));
      fixture.detectChanges();
    };
    const field = () => el.querySelector<HTMLTextAreaElement>('.reply textarea')!;
    const write = (value: string) => {
      field().value = value;
      field().dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    show('a');
    return { fixture, show, el, field, write };
  }

  it('uses the single public thread for the count, preserves verse and never requests private state for guests', async () => {
    const loaded = Promise.resolve([reply('<b>Texto</b>')]);
    get.mockReturnValue(loaded);
    const { fixture, el } = setup();
    await loaded;
    await fixture.whenStable();
    expect(get).toHaveBeenCalledOnce();
    expect(get).toHaveBeenCalledWith('/public/works/a/comments');
    expect(el.querySelector('.controls [aria-label="Comentar"]')?.textContent?.trim()).toBe('1');
    expect(el.querySelector('.body')?.textContent).toBe(work('a').value.body);
    expect(el.querySelector('.body i, .response b, .reply, app-report-form, app-collection-picker')).toBeNull();
    expect(el.querySelector('.response p')?.textContent).toBe('<b>Texto</b>');
    expect(el.querySelectorAll('.controls a[href="/entrar"]')).toHaveLength(4);
  });

  it('discards delayed comments and reactions when a different work replaces the first', async () => {
    account.set({ penName: 'Mar' });
    let finish!: () => void;
    const pending = new Promise<void>(resolve => { finish = resolve; });
    get.mockImplementation(async path => {
      if (path === '/public/works/a/comments') { await pending; return [reply('Anterior')]; }
      if (path === '/likes/a') { await pending; return { active: true }; }
      if (path === '/public/works/b/comments') return [reply('Actual')];
      return status(path);
    });
    const { fixture, show, el } = setup();
    show('b');
    await fixture.whenStable();
    finish();
    await pending;
    await fixture.whenStable();
    expect(el.querySelector('.response p')?.textContent).toBe('Actual');
    expect(el.querySelector('.like')?.getAttribute('aria-pressed')).toBe('false');
    expect(el.querySelector('#comentarios app-report-form')).toBeTruthy();
    expect(el.querySelector('.response button:not(form button)')).toBeNull();
    expect(get).not.toHaveBeenCalledWith('/collections');
  });

  it('retains drafts by work, clears them on logout and does not offer self-follow', async () => {
    account.set({ penName: 'Alba' });
    const { fixture, show, field, write } = setup();
    await fixture.whenStable();
    expect(get).not.toHaveBeenCalledWith('/following/alba');
    write('A');
    show('b');
    expect(field().value).toBe('');
    write('B');
    show('a');
    expect(field().value).toBe('A');
    account.set({ penName: null });
    await fixture.whenStable();
    expect(field()).toBeNull();
    account.set({ penName: 'Alba' });
    await fixture.whenStable();
    expect(field().value).toBe('');
  });

  it('does not duplicate a pending comment and cannot erase the draft on another work', async () => {
    account.set({ penName: 'Mar' });
    let finish!: (item: ReturnType<typeof reply>) => void;
    const pending = new Promise<ReturnType<typeof reply>>(resolve => { finish = resolve; });
    mutate.mockReturnValue(pending);
    const { fixture, el, show, write, field } = setup();
    await fixture.whenStable();
    write('Primero');
    const send = () => field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true }));
    send();
    send();
    expect(mutate).toHaveBeenCalledOnce();
    expect(mutate).toHaveBeenCalledWith('POST', '/works/a/comments', { body: 'Primero' });
    show('b');
    write('Segundo');
    finish(reply('Primero'));
    await pending;
    await fixture.whenStable();
    expect(field().value).toBe('Segundo');
    expect(el.querySelector('.response')).toBeNull();
    show('a');
    expect(field().value).toBe('');
  });

  it('updates the return target on reused routes and rejects another work’s anchor', async () => {
    const harness = await RouterTestingHarness.create();
    const router = TestBed.inject(Router);
    const visit = async (id: string, fromList: string) => {
      await router.navigateByUrl('/obras/' + id, { state: { fromList } });
      harness.detectChanges();
      return harness.routeNativeElement?.querySelector('.return')?.getAttribute('href');
    };
    const search = '/?genre=POEM&q=mar#obra-a';
    expect(await visit('a', search)).toBe(search);
    expect(await visit('b', '/autores/vera#compartida-b')).toBe('/autores/vera#compartida-b');
    expect(await visit('c', search)).toBe('/');
    expect(await visit('d', '//example.org#obra-d')).toBe('/');
  });
});
