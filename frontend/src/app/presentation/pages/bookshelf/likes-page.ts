import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicSummary } from '../../../post/application/public-works';
import { Api, apiMessage } from '../../../shared/infrastructure/api';
import { WorkCard } from '../reading/work-card';
import { ShelfNav } from './shelf-nav';

@Component({
  imports: [ShelfNav, RouterLink, WorkCard],
  template: `
    <section class="column bookshelf">
      <app-shelf-nav />
      <h1>Obras que me gustan</h1>
      @if (works(); as items) {
        @for (work of items; track work.id) {
          <app-work-card [work]="work" />
        } @empty { <p>Aquí verás las obras que marques con «Me gusta». <a routerLink="/">Explorar obras</a></p> }
      } @else if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @else { <p role="status">Cargando obras…</p> }
    </section>
  `,
})
export class LikesPage {
  private readonly api = inject(Api);
  readonly works = signal<PublicSummary[] | null>(null);
  readonly error = signal('');

  constructor() {
    this.api.get<PublicSummary[]>('/likes').then(this.works.set)
      .catch((error: unknown) => this.error.set(apiMessage(error)));
  }
}
