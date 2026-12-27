import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicSummary } from '../../../post/application/public-works';
import { Genre } from '../../../post/application/works';
import { Api, apiMessage } from '../../../shared/infrastructure/api';
import { FeedActions } from '../reading/feed-actions';
import { FeedTools } from '../reading/feed-tools';
import { WorkCard } from '../reading/work-card';
import { ShelfNav } from './shelf-nav';

@Component({
  imports: [FeedTools, ShelfNav, RouterLink, WorkCard],
  providers: [FeedActions],
  template: `
    <h1 class="sr-only">Últimas publicaciones de autores que sigo</h1>
    <app-feed-tools [genre]="genre()" [following]="true" />
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (actions.authors(); as authors) {
      @if (works() && authors.size) {
        @for (work of visible(); track work.id) {
          <app-work-card [work]="work" />
        } @empty {
          <p class="empty">No hay obras de esta selección entre las últimas publicaciones.</p>
        }
      } @else if (!authors.size) {
        <p class="empty">Aún no sigues a nadie. <a routerLink="/">Explorar obras</a></p>
      } @else if (!error()) { <p role="status">Cargando publicaciones…</p> }
      @if (authors.size) {
        <section>
          <h2>Autores que sigo</h2>
          <nav aria-label="Autores que sigo">
            @for (author of authors; track author[0]) {
              <a class="byline" [routerLink]="['/autores', author[0]]">{{ author[1] }}</a>
            }
          </nav>
        </section>
      }
    } @else if (!actions.error()) { <p role="status">Cargando autores…</p> }
    <footer><app-shelf-nav /></footer>
  `,
  styles: `
    :host { display:block; width:100%; max-width:698px; }
    footer, section, p { padding:24px var(--pad); }
    section { border-bottom:1px solid var(--line); }
    h2 { margin:0 0 12px; font:680 18px/1.35 var(--sans); letter-spacing:-.4px; }
    a { overflow-wrap:anywhere; }
  `,
})
export class FollowingPage {
  readonly actions = inject(FeedActions);
  readonly genre = input<Genre>();
  readonly works = signal<PublicSummary[] | null>(null);
  readonly error = signal('');
  readonly visible = computed(() => this.works()?.filter(work =>
    this.actions.active('following', work.authorId) && (!this.genre() || this.genre() === work.genre),
  ) ?? []);

  constructor() {
    inject(Api).get<PublicSummary[]>('/following/latest').then(this.works.set)
      .catch((error: unknown) => this.error.set(apiMessage(error)));
  }
}
