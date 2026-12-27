import { NgTemplateOutlet } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, DOCUMENT, inject, signal } from '@angular/core';
import { isActive, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BrnSwitch } from '@spartan-ng/brain/switch';
import { Icon } from './presentation/components/ui/icon';
import { Api, apiMessage } from './shared/infrastructure/api';
import { SessionState } from './user/application/session';

@Component({
  selector: 'app-root',
  imports: [Icon, NgTemplateOutlet, BrnSwitch, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly session = inject(SessionState);
  private readonly router = inject(Router);
  readonly onHome = isActive('/', this.router, { paths: 'exact', queryParams: 'ignored' });
  private readonly api = inject(Api);
  private readonly currentUrl = computed(() => this.router.lastSuccessfulNavigation()?.finalUrl);
  readonly reading = computed(() => this.currentUrl()?.root.children['primary']?.segments[0]?.path === 'obras');
  readonly searching = computed(() => {
    const params = this.currentUrl()?.queryParams;
    return this.onHome() && !!(params?.['buscar'] || params?.['q']);
  });
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  readonly darkMode = signal(false);
  readonly error = signal('');
  readonly busy = signal(false);

  constructor() {
    afterNextRender(() => {
      void this.session.refresh().catch(() => undefined);

      const preference = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
      const syncTheme = () => {
        const theme = this.document.documentElement.dataset['theme'];
        this.darkMode.set(theme ? theme === 'dark' : preference?.matches ?? false);
      };
      syncTheme();
      preference?.addEventListener('change', syncTheme);
      this.destroyRef.onDestroy(() => preference?.removeEventListener('change', syncTheme));
    });
  }

  async openProfile(): Promise<void> {
    // The session exposes only the pen name. Reposts carry the public author id.
    const navigation = this.router.lastSuccessfulNavigation();
    this.error.set('');
    this.busy.set(true);
    try {
      const { accountId } = await this.api.get<{ accountId: string }>('/reposts');
      if (navigation === this.router.lastSuccessfulNavigation() && !this.router.currentNavigation()) {
        await this.router.navigate(['/autores', accountId]);
      }
    } catch (error) {
      if (navigation === this.router.lastSuccessfulNavigation()) this.error.set(apiMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  setTheme(dark: boolean): void {
    const theme = dark ? 'dark' : 'light';
    this.document.documentElement.dataset['theme'] = theme;
    this.darkMode.set(dark);
    try {
      this.document.defaultView?.localStorage.setItem('writesphere-theme', theme);
    } catch {
      // The selected theme still applies when storage is unavailable.
    }
  }

  async logout(): Promise<void> {
    if (!this.onHome() && !(await this.router.navigateByUrl('/'))) return;
    this.error.set('');
    this.busy.set(true);
    try {
      await this.session.logout();
    } catch (error) {
      this.error.set(apiMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
