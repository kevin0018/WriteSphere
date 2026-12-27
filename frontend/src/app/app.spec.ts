import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should show the WriteSphere masthead', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('header a')?.textContent).toContain('WriteSphere');
  });

  it('signs out on the feed without treating a skipped navigation as cancellation', async () => {
    const app = TestBed.createComponent(App).componentInstance;
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(false);
    const logout = vi.spyOn(app.session, 'logout').mockResolvedValue();
    expect(app.onHome()).toBe(true);
    await app.logout();
    expect(navigate).not.toHaveBeenCalled();
    expect(logout).toHaveBeenCalledOnce();
  });
});
