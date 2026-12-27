import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api } from '../../../shared/infrastructure/api';
import { SessionState } from '../../../user/application/session';
import { ProfilePage } from './profile-page';

describe('Author profile', () => {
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
