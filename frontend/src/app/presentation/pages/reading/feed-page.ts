import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { BrnButton } from '@spartan-ng/brain/button';
import { nextPage, PublicResult, WorkPage } from '../../../post/application/public-works';
import { Genre } from '../../../post/application/works';
import { MaritimeCover } from '../../components/layout/maritime-cover';
import { PublicError } from './public-error';
import { WorkCard } from './work-card';

@Component({
  imports: [BrnButton, MaritimeCover, RouterLink, WorkCard, PublicError],
  template: `
    @if (feed().value; as page) {
      <section class="column feed">
        <header class="atlas-heading">
          <h1>Portada</h1>
          <nav class="genres" aria-label="Filtrar por género">
            <a brnButton class="filter-button" routerLink="/" [queryParams]="{ q: searchTerm() }"
              [attr.aria-current]="!genre() ? 'page' : null">Todas</a>
            <a brnButton class="filter-button" routerLink="/" [queryParams]="{ genre: 'POEM', q: searchTerm() }"
              [attr.aria-current]="genre() === 'POEM' ? 'page' : null">Poemas</a>
            <a brnButton class="filter-button" routerLink="/" [queryParams]="{ genre: 'MICROFICTION', q: searchTerm() }"
              [attr.aria-current]="genre() === 'MICROFICTION' ? 'page' : null">Microrrelatos</a>
          </nav>
        </header>
        <form class="feed-search" role="search" action="/" method="get" (submit)="search($event, searchInput.value)">
          <label>
            Buscar obras
            <input #searchInput type="search" name="q" [value]="searchTerm() ?? ''" maxlength="160"
              placeholder="Título o seudónimo" />
          </label>
          @if (genre(); as selectedGenre) {
            <input type="hidden" name="genre" [value]="selectedGenre" />
          }
          <button brnButton class="primary" type="submit">Buscar</button>
          @if (searchTerm()) {
            <a brnButton class="secondary" routerLink="/" [queryParams]="{ genre: genre() }">Limpiar búsqueda</a>
          }
        </form>
        @for (work of page.items; track work.id; let first = $first) {
          <app-work-card [work]="work" [layout]="first && !before() ? 'featured' : 'index'" />
        } @empty {
          <div class="atlas-empty">
            <app-maritime-cover [eager]="true" />
            <div>
              @if (searchTerm(); as term) {
                <h2>No se encontraron obras</h2>
                <p>No hay resultados para «{{ term }}». Prueba otro título o seudónimo.</p>
              } @else {
                <h2>Poemas y microrrelatos</h2>
                <p>Todavía no hay obras publicadas en esta selección.</p>
              }
            </div>
          </div>
        }
        <nav class="pagination" aria-label="Páginas de obras">
          @if (before()) {
            <a brnButton class="secondary" routerLink="/" [queryParams]="{ genre: genre(), q: searchTerm() }">Últimas publicaciones</a>
          }
          @if (page.next; as next) {
            <a brnButton class="secondary" routerLink="/" [queryParams]="{ ...pageParams(next), genre: genre(), q: searchTerm() }">
              Obras anteriores →
            </a>
          }
        </nav>
      </section>
    } @else { <app-public-error [status]="feed().status" /> }
  `,
})
export class FeedPage {
  readonly feed = input.required<PublicResult<WorkPage>>();
  readonly genre = input<Genre>();
  readonly before = input<string>();
  readonly q = input<string | string[]>();
  readonly searchTerm = computed(() => {
    const query = this.q();
    return (Array.isArray(query) ? query[0] : query)?.trim() || null;
  });
  private readonly router = inject(Router);
  readonly pageParams = nextPage;

  search(event: Event, query: string): void {
    event.preventDefault();
    void this.router.navigate(['/'], { queryParams: { q: query.trim() || null, genre: this.genre() } });
  }
}
