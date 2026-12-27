import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReadingCollection } from '../../../engagement/application/collections';
import { Api, apiMessage } from '../../../shared/infrastructure/api';

@Component({
  selector: 'app-collection-picker',
  imports: [RouterLink],
  template: `
    <details #panel (toggle)="panel.open && load()">
      <summary>Añadir a una colección</summary>
      <div class="form-stack">
        @for (entry of entries(); track entry.id) {
          <button class="secondary" [disabled]="busy()" (click)="add(entry)">
            {{ entry.name }} · {{ entry.shared ? 'Pública' : 'Privada' }}
          </button>
        }
        <a routerLink="/estanteria/colecciones">Crear o gestionar colecciones</a>
        @if (message()) { <p role="status">{{ message() }}</p> }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      </div>
    </details>
  `,
  styles: 'button { max-width: 100%; overflow-wrap: anywhere; }',
})
export class CollectionPicker {
  private readonly api = inject(Api);
  readonly id = input.required<string>();
  readonly entries = signal<ReadingCollection[]>([]);
  readonly error = signal('');
  readonly message = signal('');
  readonly busy = signal(false);

  async load() {
    if (this.busy()) return;
    this.entries.set([]);
    this.message.set('');
    this.error.set('');
    try {
      this.entries.set(await this.api.get<ReadingCollection[]>('/collections'));
    } catch (error) {
      this.error.set(apiMessage(error));
    }
  }

  async add(entry: ReadingCollection) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      await this.api.mutate('PUT', '/collections/' + entry.id + '/works/' + this.id());
      this.message.set('Obra guardada en «' + entry.name + '».');
    } catch (error) {
      this.error.set(apiMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
