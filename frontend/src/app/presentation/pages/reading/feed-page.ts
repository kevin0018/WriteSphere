import { afterRenderEffect, Component, computed, ElementRef, inject, input, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { nextPage, PublicResult, WorkPage } from '../../../post/application/public-works';
import { Genre } from '../../../post/application/works';
import { Icon } from '../../components/ui/icon';
import { FeedActions } from './feed-actions';
import { FeedTools } from './feed-tools';
import { PublicError } from './public-error';
import { WorkCard } from './work-card';

@Component({
  imports: [FeedTools, Icon, RouterLink, WorkCard, PublicError],
  providers: [FeedActions],
  template: `
    @if (feed().value; as page) {
      <h1 class="sr-only">Portada</h1>
      <app-feed-tools [genre]="genre()" [searchParams]="searchParams()" />
      @if (searchTerm() || buscar()) {
        <form role="search" action="/" method="get" (submit)="search($event, searchInput.value)">
          <input #searchInput type="search" name="q" [value]="searchTerm() ?? ''" maxlength="160"
            placeholder="Título o seudónimo" aria-label="Título o seudónimo" />
          @if (genre(); as selectedGenre) {
            <input type="hidden" name="genre" [value]="selectedGenre" />
          }
          <button type="submit" aria-label="Buscar obras"><app-icon name="search" /></button>
          <a routerLink="/" [queryParams]="{ genre: genre() }" aria-label="Limpiar búsqueda" title="Limpiar búsqueda">
            <app-icon name="close" />
          </a>
        </form>
      }
      @for (work of page.items; track work.id) {
        <app-work-card [work]="work" />
      } @empty {
        <div class="feed-empty">
          @if (searchTerm(); as term) {
            <h2>No se encontraron obras</h2>
            <p>No hay resultados para «{{ term }}». Prueba otro título o seudónimo.</p>
          } @else {
            <h2>Poemas y microrrelatos</h2>
            <p>Todavía no hay obras publicadas en esta selección.</p>
          }
        </div>
      }
      <nav class="pagination" aria-label="Páginas de obras">
        @if (before()) {
          <a routerLink="/" [queryParams]="{ ...searchParams(), genre: genre() }">Últimas publicaciones</a>
        }
        @if (page.next; as next) {
          <a routerLink="/" [queryParams]="{ ...pageParams(next), ...searchParams(), genre: genre() }">
            Obras anteriores →
          </a>
        }
      </nav>
    } @else { <app-public-error [status]="feed().status" /> }
  `,
  styles: `
    :host { display:block; width:100%; max-width:698px; }
    form { display:flex; align-items:center; padding:18px var(--pad); border-bottom:1px solid var(--line); }
    input { flex:1; min-width:0; border-radius:10px; height:44px; }
    form a, button, .pagination a {
      display:inline-flex; align-items:center; justify-content:center;
      min-height:44px; min-width:44px; color:var(--accent);
    }
    app-icon { font-size:20px; }
    .pagination { padding-inline:var(--pad); }
    .feed-empty { padding:40px var(--pad); overflow-wrap:anywhere; }
    .feed-empty p { margin-top:.7rem; color:var(--muted); }
  `,
})
export class FeedPage {
  readonly feed = input.required<PublicResult<WorkPage>>();
  readonly genre = input<Genre>();
  readonly before = input<string>();
  readonly q = input<string | string[]>();
  readonly buscar = input<string>();
  readonly searchTerm = computed(() => {
    const query = this.q();
    return (Array.isArray(query) ? query[0] : query)?.trim() || null;
  });
  readonly searchParams = computed(() => ({
    q: this.searchTerm(), buscar: this.buscar() && !this.searchTerm() ? '1' : null,
  }));
  private readonly router = inject(Router);
  readonly pageParams = nextPage;
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  constructor() {
    const route = inject(ActivatedRoute);
    afterRenderEffect(() => {
      if (this.buscar() && !route.snapshot.fragment) this.field()?.nativeElement.focus();
    });
  }

  search(event: Event, query: string): void {
    event.preventDefault();
    void this.router.navigate(['/'], { queryParams: { q: query.trim() || null, genre: this.genre() } });
  }
}
