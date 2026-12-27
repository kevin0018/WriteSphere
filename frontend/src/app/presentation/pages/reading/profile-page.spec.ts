import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api } from '../../../shared/infrastructure/api';
import { SessionState } from '../../../user/application/session';
import { ProfilePage } from './profile-page';

describe('Author profile', () => {
  it('gives an author’s own work and its repost distinct reading targets', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: SessionState, useValue: { account: signal({ penName: null }) } }],
    });
    const fixture = TestBed.createComponent(ProfilePage);
    const work = {
      id: 'one', title: 'Río', penName: 'Mar', authorId: 'mar', genre: 'POEM', excerpt: 'El agua',
      publishedAt: '2026-11-22T12:00:00Z',
    };
    fixture.componentRef.setInput('profile', {
      status: 200, value: { id: 'mar', penName: 'Mar', works: { items: [work], next: null } },
    });
    fixture.componentRef.setInput('reposts', { status: 200, value: [work] });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const ids = () => [...el.querySelectorAll('article')].map(article => article.id);
    expect(ids()).toEqual(['obra-one', 'compartida-one']);
    const links = el.querySelectorAll<HTMLAnchorElement>('.index-entries a');
    expect([...links].map(link => link.hash)).toEqual(ids().map(id => '#' + id));
    fixture.componentRef.setInput('before', work.publishedAt);
    await fixture.whenStable();
    expect(ids()).toEqual(['obra-one']);
    expect(el.querySelectorAll('.index-entries a')).toHaveLength(1);
  });

  it('only offers follow on other profiles and loads fresh state when changing authors', async () => {
    const account = signal<{ penName: string | null }>({ penName: null });
    const get = vi.fn().mockResolvedValue({ active: false });
    const mutate = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: SessionState, useValue: { account } },
        { provide: Api, useValue: { get, mutate } }],
    });
    const fixture = TestBed.createComponent(ProfilePage);
    const profile = (id: string) => fixture.componentRef.setInput('profile', {
      status: 200, value: { id, penName: id, works: { items: [], next: null } },
    });
    const button = () => (fixture.nativeElement as HTMLElement).querySelector('button');
    profile('Luna');
    await fixture.whenStable();
    expect(button()).toBeNull();
    account.set({ penName: 'Luna' });
    await fixture.whenStable();
    expect(button()).toBeNull();
    expect(get).not.toHaveBeenCalled();
    profile('Mar');
    await fixture.whenStable();
    expect(button()?.textContent).toContain('Seguir');
    button()!.click();
    await fixture.whenStable();
    expect(mutate).toHaveBeenCalledWith('PUT', '/following/Mar');
    expect(button()?.textContent).toContain('Dejar de seguir');
    button()!.click();
    await fixture.whenStable();
    expect(mutate).toHaveBeenCalledWith('DELETE', '/following/Mar');
    profile('Sol');
    await fixture.whenStable();
    expect(get).toHaveBeenLastCalledWith('/following/Sol');
  });
});
