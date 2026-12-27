import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CollectionState, ReadingCollection } from '../../../engagement/application/collections';
import { PublicSummary } from '../../../post/application/public-works';
import { Api, apiMessage } from '../../../shared/infrastructure/api';
import { ShelfNav } from './shelf-nav';

@Component({
  imports: [FormsModule, RouterLink, ShelfNav],
  template: `
    <section class="column">
      <app-shelf-nav />
      <h1>Mis colecciones</h1>
      <p>Empiezan como privadas. Al compartirlas, solo se muestran las obras que añadas a cada colección.</p>
      @if (entries(); as list) {
        <form class="form-stack" (ngSubmit)="create()">
          <label>Nueva colección <input name="name" maxlength="80" required [(ngModel)]="name" /></label>
          <button class="primary" [disabled]="busy() || !name.trim()">Crear colección</button>
        </form>
        @for (entry of list; track entry.id) {
          <article class="work-card">
            <p class="genre">{{ entry.shared ? 'Pública' : 'Privada' }}</p>
            <h2>{{ entry.name }}</h2>
            <div class="toolbar">
              <button class="text-button" [disabled]="busy()" (click)="open(entry)">
                {{ selected() === entry.id ? 'Cerrar' : 'Gestionar' }}
              </button>
              @if (entry.shared) { <a [routerLink]="['/colecciones', entry.id]">Ver enlace público</a> }
            </div>
            @if (selected() === entry.id) {
              <form class="form-stack" (ngSubmit)="edit(entry)">
                <label>Nombre <input name="title" maxlength="80" required [(ngModel)]="title" /></label>
                <label>Visibilidad
                  <select name="shared" [(ngModel)]="shared">
                    <option [ngValue]="false">Privada</option>
                    <option [ngValue]="true">Pública para cualquiera con el enlace</option>
                  </select>
                </label>
                <button class="secondary" [disabled]="busy() || !title.trim()">Guardar cambios</button>
              </form>
              @for (work of works(); track work.id) {
                <div class="toolbar">
                  <a [routerLink]="['/obras', work.id]">{{ work.title }}</a>
                  <button class="text-button" [disabled]="busy()" (click)="remove(entry, work)">Quitar obra</button>
                </div>
              } @empty { <p>Sin obras disponibles. <a routerLink="/">Explorar obras</a></p> }
              <details>
                <summary>Eliminar colección</summary>
                <button class="secondary" [disabled]="busy()" (click)="erase(entry)">Confirmar eliminación</button>
              </details>
            }
          </article>
        }
      } @else if (!error()) { <p role="status">Cargando colecciones…</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    </section>
  `,
  styles: `
    summary { margin-block: 1rem; cursor: pointer; color: var(--error); }
    a { overflow-wrap: anywhere; }
  `,
})
export class CollectionsPage {
  private readonly api = inject(Api);
  private readonly selections = inject(CollectionState).selections();
  readonly entries = signal<ReadingCollection[] | null>(null);
  readonly selected = signal('');
  readonly works = signal<PublicSummary[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  name = '';
  title = '';
  shared = false;

  constructor() {
    void this.run(async () => {
      const entries = await this.api.get<ReadingCollection[]>('/collections');
      this.entries.set(entries);
      this.selections?.reconcile(entries);
    });
  }

  create() {
    if (!this.name.trim()) return;
    return this.run(async () => {
      const entry = await this.api.mutate<ReadingCollection>('POST', '/collections', { name: this.name });
      this.entries.update((list) => [entry, ...list ?? []]);
      this.name = '';
    });
  }

  open(entry: ReadingCollection) {
    if (this.selected() === entry.id) return this.selected.set('');
    return this.run(async () => {
      this.works.set(await this.api.get<PublicSummary[]>('/collections/' + entry.id + '/works'));
      this.selections?.replace(entry.id, this.works());
      this.selected.set(entry.id);
      this.title = entry.name;
      this.shared = entry.shared;
    });
  }

  edit(entry: ReadingCollection) {
    if (!this.title.trim()) return;
    return this.run(async () => {
      const changes = { name: this.title.trim(), shared: this.shared };
      await this.api.mutate('PUT', '/collections/' + entry.id, changes);
      this.entries.update((list) => list!.map((item) => item === entry ? { ...item, ...changes } : item));
      this.selected.set('');
    });
  }

  remove(entry: ReadingCollection, work: PublicSummary) {
    return this.run(async () => {
      await this.api.mutate('DELETE', '/collections/' + entry.id + '/works/' + work.id);
      this.works.update((items) => items.filter((item) => item !== work));
      this.selections?.replace(entry.id, this.works());
    });
  }

  erase(entry: ReadingCollection) {
    return this.run(async () => {
      await this.api.mutate('DELETE', '/collections/' + entry.id);
      this.entries.update((list) => list!.filter((item) => item !== entry));
      this.selections?.reconcile(this.entries()!);
      this.selected.set('');
    });
  }

  private async run(action: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch (error) {
      this.error.set(apiMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
