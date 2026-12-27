import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CollectionState, ReadingCollection } from '../../../engagement/application/collections';
import { Api, apiMessage } from '../../../shared/infrastructure/api';
import { Icon } from '../../components/ui/icon';

@Component({
  selector: 'app-collection-picker',
  imports: [FormsModule, Icon, RouterLink],
  styleUrls: ['./reading-controls.css', './collection-picker.css'],
  template: `
    <button class="ic" type="button" aria-label="Añadir a una colección" title="Añadir a una colección"
      aria-haspopup="dialog" (click)="open(panel)">
      <app-icon name="collection" />
      @if (added().size) { <app-icon class="check" name="check" /> }
    </button>
    <dialog #panel aria-label="Añadir a una colección" (click)="$event.stopPropagation()">
      <header>
        <h2>Añadir a una colección</h2>
        <button class="ic" type="button" aria-label="Cerrar" (click)="panel.close()"><app-icon name="close" /></button>
      </header>
      @if (entries(); as list) {
        @for (entry of list; track entry.id) {
          <button type="button" class="pick" [disabled]="busy() || added().has(entry.id)" (click)="add(entry)">
            <span>{{ entry.name }} · {{ entry.shared ? 'Pública' : 'Privada' }}</span>
            @if (added().has(entry.id)) { <app-icon name="check" /> }
          </button>
        }
        <form (ngSubmit)="add()">
          <label>Nueva colección privada
            <input name="name" maxlength="80" placeholder="Nombre" required [(ngModel)]="name" [disabled]="busy()" />
          </label>
          <button class="primary" [disabled]="busy() || !name.trim()">Crear y añadir</button>
        </form>
      } @else if (busy()) { <p role="status">Cargando colecciones…</p> }
      @if (message()) { <p role="status">{{ message() }}</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      <a routerLink="/estanteria/colecciones">Crear o gestionar colecciones</a>
    </dialog>
  `,
})
export class CollectionPicker {
  private readonly api = inject(Api);
  readonly id = input.required<string>();
  readonly entries = signal<ReadingCollection[] | null>(null);
  private readonly selections = inject(CollectionState).selections;
  readonly added = computed(() => this.selections()?.containing(this.id()) ?? new Set<string>());
  readonly error = signal('');
  readonly message = signal('');
  readonly busy = signal(false);
  name = '';

  async open(panel: HTMLDialogElement) {
    panel.showModal();
    if (this.busy()) return;
    const state = this.selections();
    this.entries.set(null);
    this.message.set('');
    this.error.set('');
    this.busy.set(true);
    try {
      const entries = await this.api.get<ReadingCollection[]>('/collections');
      this.entries.set(entries);
      state?.reconcile(entries);
    } catch (error) {
      this.error.set(apiMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async add(entry?: ReadingCollection) {
    if (this.busy() || (!entry && !this.name.trim())) return;
    const workId = this.id();
    const state = this.selections();
    this.busy.set(true);
    this.message.set('');
    this.error.set('');
    try {
      if (!entry) {
        const created = await this.api.mutate<ReadingCollection>('POST', '/collections', { name: this.name.trim() });
        this.entries.update(list => [created, ...(list ?? [])]);
        this.name = '';
        entry = created;
      }
      const collectionId = entry.id;
      await this.api.mutate('PUT', '/collections/' + collectionId + '/works/' + workId);
      state?.add(collectionId, workId);
      this.message.set('Obra guardada en «' + entry.name + '».');
    } catch (error) {
      this.error.set(apiMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
