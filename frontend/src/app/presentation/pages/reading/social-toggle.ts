import { Component, inject, input, signal } from '@angular/core';
import { Api, apiMessage } from '../../../shared/infrastructure/api';

@Component({
  selector: 'app-social-toggle',
  template: `
    <button class="secondary" type="button" [disabled]="busy() || active() === null"
      (click)="toggle()">{{ active() ? undo() : action() }}</button>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
  `,
})
export class SocialToggle {
  private readonly api = inject(Api);
  readonly path = input.required<string>();
  readonly action = input.required<string>();
  readonly undo = input.required<string>();
  readonly busy = signal(false);
  readonly active = signal<boolean | null>(null);
  readonly error = signal('');

  async ngOnInit() {
    try {
      const status = await this.api.get<{ active: boolean }>(this.path());
      this.active.set(status.active);
    } catch (error) {
      this.error.set(apiMessage(error));
    }
  }

  async toggle() {
    const active = this.active();
    if (active === null || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.mutate(active ? 'DELETE' : 'PUT', this.path());
      this.active.set(!active);
    } catch (error) {
      this.error.set(apiMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
