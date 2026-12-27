import { Component, effect, inject, input, signal } from '@angular/core';
import { Api, apiMessage } from '../../../shared/infrastructure/api';
import { Icon } from '../../components/ui/icon';

@Component({
  selector: 'app-social-toggle',
  imports: [Icon],
  template: `
    @let label = active() ? undo() : action();
    <button type="button" [class]="variant() === 'follow' ? 'follow' : variant() === 'plain' ? 'secondary' : 'ic ' + variant()"
      [disabled]="busy() || active() === null" [attr.aria-label]="label" [title]="label"
      [attr.aria-pressed]="active()" (click)="toggle()">
      @switch (variant()) {
        @case ('follow') {
          <app-icon [name]="active() ? 'check' : 'plus'" />
          {{ active() ? 'Siguiendo' : action() }}
        }
        @case ('like') {
          <app-icon name="heart" [class.filled]="active()" /><span class="long">Me gusta</span>
        }
        @case ('repost') {
          <app-icon name="repost" /><span class="long">Compartir</span>
          @if (active()) { <app-icon class="check" name="check" /> }
        }
        @default { <ng-content />{{ label }} }
      }
    </button>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
  `,
  styleUrl: './reading-controls.css',
  styles: `
    :host { display: inline-flex; flex-direction: column; align-items: start; }
    .follow {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0 14px;
      min-height: 34px;
      gap: 4px;
      color: var(--accent);
      background: var(--page);
      font: 660 13px/1.3 var(--sans);
      letter-spacing: -.18px;
      border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
      border-radius: 22px;
      white-space: nowrap;
    }
    .follow app-icon { width: 15px; height: 15px; }
    .follow:hover { background: var(--active); }
    .follow[aria-pressed=true] { color: var(--muted); font-weight: 490; }
    .error { max-width: 16rem; font-size: .84rem; }
    @media (max-width: 370px) {
      .follow { padding: 0 10px; }
      .follow app-icon { display: none; }
    }
  `,
})
export class SocialToggle {
  private readonly api = inject(Api);
  readonly path = input.required<string>();
  readonly action = input.required<string>();
  readonly undo = input.required<string>();
  readonly variant = input<'plain' | 'like' | 'repost' | 'follow'>('plain');
  readonly busy = signal(false);
  readonly active = signal<boolean | null>(null);
  readonly error = signal('');
  private generation = 0;

  constructor() {
    effect(() => {
      const generation = ++this.generation;
      this.active.set(null);
      this.busy.set(false);
      this.error.set('');
      this.api.get<{ active: boolean }>(this.path()).then(({ active }) => {
        if (generation === this.generation) this.active.set(active);
      }).catch((error: unknown) => {
        if (generation === this.generation) this.error.set(apiMessage(error));
      });
    });
  }

  async toggle() {
    const active = this.active();
    if (active === null || this.busy()) return;
    const generation = this.generation;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.mutate(active ? 'DELETE' : 'PUT', this.path());
      if (generation === this.generation) this.active.set(!active);
    } catch (error) {
      if (generation === this.generation) this.error.set(apiMessage(error));
    } finally {
      if (generation === this.generation) this.busy.set(false);
    }
  }
}
