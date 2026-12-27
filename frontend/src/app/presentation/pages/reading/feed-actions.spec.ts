import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PublicSummary } from '../../../post/application/public-works';
import { Api } from '../../../shared/infrastructure/api';
import { SessionState } from '../../../user/application/session';
import { FollowingPage } from '../bookshelf/following-page';
import { FeedPage } from './feed-page';

const poem: PublicSummary = {
  id: 'one', authorId: 'ana', penName: 'Ana', excerpt: 'Sal', genre: 'POEM', title: 'Mar',
  publishedAt: '2026-03-16T10:00:00Z',
};
const story = { ...poem, genre: 'MICROFICTION' as const, id: 'two', title: 'Río' };
const own = { ...poem, id: 'mine', authorId: 'sol', penName: 'Sol' };
const feed = { value: { items: [poem, story, own], next: null }, status: 200 };

describe('Feed actions', () => {
  const account = signal<{ penName: string | null }>({ penName: 'Sol' });
  const get = vi.fn<(path: string) => Promise<unknown>>();
  const mutate = vi.fn();

  beforeEach(() => {
    account.set({ penName: 'Sol' });
    get.mockReset().mockImplementation(async path => {
      if (path === '/reposts') return { accountId: 'sol', works: [story] };
      if (path === '/bookshelf') return [poem];
      return [];
    });
    mutate.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]), { provide: SessionState, useValue: { account } },
        { provide: Api, useValue: { get, mutate } },
      ],
    });
  });

  it('hydrates private state once, shares follows by author and suppresses duplicate mutations', async () => {
    const fixture = TestBed.createComponent(FeedPage);
    fixture.componentRef.setInput('feed', feed);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const follows = el.querySelectorAll<HTMLButtonElement>('button.follow');
    expect(follows).toHaveLength(2);
    expect(el.querySelector('#obra-mine .follow')).toBeNull();
    expect(get.mock.calls.map(([path]) => path).sort()).toEqual(['/bookshelf', '/following', '/likes', '/reposts']);
    const control = (id: string, kind: string) =>
      el.querySelector<HTMLButtonElement>('#obra-' + id + ' [data-action="' + kind + '"]')!;
    expect(control('one', 'bookshelf').getAttribute('aria-pressed')).toBe('true');
    expect(control('two', 'reposts').getAttribute('aria-pressed')).toBe('true');
    expect(control('two', 'bookshelf').getAttribute('aria-pressed')).toBe('false');
    follows[0].click();
    follows[1].click();
    await fixture.whenStable();
    expect(mutate).toHaveBeenCalledOnce();
    expect(mutate).toHaveBeenCalledWith('PUT', '/following/ana');
    expect(follows[1].getAttribute('aria-pressed')).toBe('true');
    control('one', 'likes').click();
    control('two', 'reposts').click();
    control('one', 'bookshelf').click();
    await fixture.whenStable();
    expect(mutate).toHaveBeenCalledWith('PUT', '/likes/one');
    expect(mutate).toHaveBeenCalledWith('DELETE', '/reposts/two');
    expect(mutate).toHaveBeenCalledWith('DELETE', '/bookshelf/one');
    expect(control('one', 'likes').getAttribute('aria-pressed')).toBe('true');
    expect(control('two', 'likes').getAttribute('aria-pressed')).toBe('false');
    expect(get).toHaveBeenCalledTimes(4);
  });

  it('ignores a previous reader’s delayed list and clears all private controls on logout', async () => {
    let finishSol!: (data: PublicSummary[]) => void;
    let finishMar!: (data: PublicSummary[]) => void;
    const solLikes = new Promise<PublicSummary[]>(resolve => { finishSol = resolve; });
    const marLikes = new Promise<PublicSummary[]>(resolve => { finishMar = resolve; });
    get.mockImplementation(path => {
      if (path === '/likes') return account().penName === 'Sol' ? solLikes : marLikes;
      return Promise.resolve(path === '/reposts' ? { works: [] } : []);
    });
    const fixture = TestBed.createComponent(FeedPage);
    fixture.componentRef.setInput('feed', feed);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const like = () => el.querySelector<HTMLButtonElement>('[data-action="likes"]');
    const previousPicker = el.querySelector('app-collection-picker');
    expect(previousPicker).toBeTruthy();
    expect(like()?.disabled).toBe(true);
    expect(get).toHaveBeenCalledTimes(4);
    account.set({ penName: 'Mar' });
    fixture.detectChanges();
    expect(get).toHaveBeenCalledTimes(8);
    expect(el.querySelector('app-collection-picker')).not.toBe(previousPicker);
    expect(like()?.disabled).toBe(true);

    // Flush each request independently. An unresolved mock is not an Angular pending task.
    finishMar([]);
    await marLikes;
    fixture.detectChanges();
    expect(like()?.disabled).toBe(false);
    expect(like()?.getAttribute('aria-pressed')).toBe('false');
    finishSol([poem]);
    await solLikes;
    fixture.detectChanges();
    expect(like()?.getAttribute('aria-pressed')).toBe('false');
    account.set({ penName: null });
    await fixture.whenStable();
    expect(like()).toBeNull();
    expect(el.querySelector('app-collection-picker')).toBeNull();
    expect(get).toHaveBeenCalledTimes(8);
  });

  it('retains the last confirmed state after a rejected change and permits a retry', async () => {
    const fixture = TestBed.createComponent(FeedPage);
    fixture.componentRef.setInput('feed', feed);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const button = el.querySelector<HTMLButtonElement>('[data-action="bookshelf"]')!;
    mutate.mockRejectedValueOnce(new Error('offline'));
    button.click();
    await fixture.whenStable();
    expect(el.querySelector('[role=alert]')).toBeTruthy();
    expect(button.getAttribute('aria-pressed')).toBe('true');
    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(el.querySelector('[role=alert]')).toBeNull();
  });

  it('uses the following timeline, filters it by genre and removes every work on unfollow', async () => {
    get.mockImplementation(async path => {
      if (path === '/following') return [{ id: 'ana', penName: 'Ana' }];
      if (path === '/following/latest') return [poem, story];
      return path === '/reposts' ? { works: [] } : [];
    });
    const fixture = TestBed.createComponent(FollowingPage);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('article')).toHaveLength(2);
    fixture.componentRef.setInput('genre', 'MICROFICTION');
    await fixture.whenStable();
    expect(el.querySelectorAll('article')).toHaveLength(1);
    expect(el.querySelector('h2 a')?.textContent).toBe('Río');
    el.querySelector<HTMLButtonElement>('button.follow')!.click();
    await fixture.whenStable();
    expect(mutate).toHaveBeenCalledWith('DELETE', '/following/ana');
    expect(el.querySelectorAll('article')).toHaveLength(0);
    expect(el.textContent).toContain('Aún no sigues a nadie');
    expect(get).toHaveBeenCalledTimes(5);
  });
});
