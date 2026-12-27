import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicSummary } from '../../../post/application/public-works';
import { Api, apiMessage } from '../../../shared/infrastructure/api';
import { WorkCard } from '../reading/work-card';
import { ShelfNav } from './shelf-nav';

interface MyReposts { accountId: string; works: PublicSummary[]; }

@Component({
  imports: [ShelfNav, RouterLink, WorkCard],
  template: `
    <section class="column bookshelf">
      <app-shelf-nav />
      <h1>Obras compartidas</h1>
      @if (reposts(); as selection) {
        <p class="empty">Estas obras son visibles en <a [routerLink]="['/autores', selection.accountId]">mi perfil público</a>.</p>
        @for (work of selection.works; track work.id) {
          <app-work-card [work]="work" />
        } @empty { <p>Aún no has compartido ninguna obra. <a routerLink="/">Explorar obras</a></p> }
      } @else if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @else { <p role="status">Cargando obras…</p> }
    </section>
  `,
})
export class RepostsPage {
  private readonly api = inject(Api);
  readonly reposts = signal<MyReposts | null>(null);
  readonly error = signal('');

  constructor() {
    this.api.get<MyReposts>('/reposts').then(this.reposts.set)
      .catch((error: unknown) => this.error.set(apiMessage(error)));
  }
}
