import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicSummary } from '../../../post/application/public-works';
import { Api, apiMessage } from '../../../shared/infrastructure/api';
import { WorkCard } from '../reading/work-card';
import { ShelfNav } from './shelf-nav';

interface Author { id: string; penName: string; }

@Component({
  imports: [ShelfNav, RouterLink, WorkCard],
  template: `
    <section class="column bookshelf">
      <app-shelf-nav />
      <h1>Autores que sigo</h1>
      @if (authors(); as list) {
        <nav aria-label="Autores que sigo">
          @for (author of list; track author.id) {
            <a class="byline" [routerLink]="['/autores', author.id]">{{ author.penName }}</a>
          } @empty { <p>Aún no sigues a nadie. <a routerLink="/">Explorar obras</a></p> }
        </nav>
        @if (list.length) {
          <h2>Últimas publicaciones</h2>
          @for (work of works(); track work.id) {
            <app-work-card [work]="work" />
          } @empty { <p class="empty">Todavía no hay obras publicadas.</p> }
        }
      } @else if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @else { <p role="status">Cargando autores…</p> }
    </section>
  `,
  styles: `
    h2 { margin-block: 2rem 1rem; }
    a { overflow-wrap: anywhere; }
  `,
})
export class FollowingPage {
  private readonly api = inject(Api);
  readonly authors = signal<Author[] | null>(null);
  readonly works = signal<PublicSummary[]>([]);
  readonly error = signal('');

  constructor() {
    Promise.all([this.api.get<Author[]>('/following'), this.api.get<PublicSummary[]>('/following/latest')])
      .then(([authors, works]) => {
        this.authors.set(authors);
        this.works.set(works);
      }).catch((error: unknown) => this.error.set(apiMessage(error)));
  }
}
