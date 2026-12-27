import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, apiMessage } from '../../../shared/infrastructure/api';

@Component({
  selector: 'app-report-form',
  imports: [FormsModule],
  styles: `
    :host { display: block; margin-top: 8px; }
    summary { width: fit-content; color: var(--muted); font: 500 13px/32px var(--sans); }
    summary:hover { color: var(--accent); }
    form { margin-top: 8px; }
    p { font-size: 14px; }
  `,
  template: `
    <details #panel>
      <summary>Reportar {{ comment() ? 'comentario' : 'obra' }}</summary>
      <form class="form-stack" (ngSubmit)="report(panel)">
        <label>Motivo <textarea name="reason" rows="4" required maxlength="1000" [(ngModel)]="reason"></textarea></label>
        <button class="secondary" [disabled]="busy() || !reason.trim()">Enviar reporte</button>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      </form>
    </details>
    @if (sent()) { <p role="status">Reporte recibido.</p> }
  `,
})
export class ReportForm {
  private readonly api = inject(Api);
  readonly id = input.required<string>();
  readonly comment = input<string>();
  readonly error = signal('');
  readonly sent = signal(false);
  readonly busy = signal(false);
  reason = '';

  async report(panel: HTMLDetailsElement): Promise<void> {
    if (this.busy() || !this.reason.trim()) return;
    this.busy.set(true);
    this.error.set('');
    this.sent.set(false);
    try {
      const target = '/works/' + this.id() + (this.comment() ? '/comments/' + this.comment() : '');
      await this.api.mutate('POST', target + '/reports', { reason: this.reason.trim() });
      this.sent.set(true);
      this.reason = '';
      panel.open = false;
      panel.querySelector('summary')?.focus();
    } catch (error) {
      this.error.set(apiMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
