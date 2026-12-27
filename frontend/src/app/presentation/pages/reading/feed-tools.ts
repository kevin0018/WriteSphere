import { Component, computed, ElementRef, inject, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Genre } from '../../../post/application/works';
import { Icon } from '../../components/ui/icon';
import { FeedActions } from './feed-actions';

@Component({
  selector: 'app-feed-tools',
  imports: [Icon, RouterLink],
  host: { '(document:click)': 'closeOutside($event)' },
  styleUrl: './feed-tools.css',
  template: `
    <header>
      <nav aria-label="Publicaciones">
        <a routerLink="/" [queryParams]="{ genre: genre() }"
          [attr.aria-current]="following() ? null : 'page'">Descubrir</a>
        <a routerLink="/estanteria/siguiendo" [queryParams]="{ genre: genre() }"
          [attr.aria-current]="following() ? 'page' : null">Siguiendo</a>
      </nav>
      <details #filter (keydown.escape)="filter.open = false; trigger.focus()">
        <summary #trigger [attr.aria-label]="'Filtrar por género: ' + label()">
          {{ label() }} <app-icon name="chevron" />
        </summary>
        <div>
          @for (option of options; track option.label) {
            <a [routerLink]="[]" [queryParams]="{ ...searchParams(), genre: option.genre }"
              [attr.aria-current]="genre() === option.genre ? 'page' : null"
              (click)="filter.open = false; trigger.focus()">{{ option.label }}</a>
          }
        </div>
      </details>
    </header>
    @if (actions.error(); as error) {
      <p role="alert">{{ error }}
        @if (actions.retryable()) { <button type="button" (click)="actions.retry()">Reintentar</button> }
      </p>
    }
  `,
})
export class FeedTools {
  readonly actions = inject(FeedActions);
  readonly genre = input<Genre>();
  readonly following = input(false);
  readonly searchParams = input<Record<string, string | null>>({});
  readonly options = [
    { genre: undefined, label: 'Todo' },
    { genre: 'POEM', label: 'Poemas' },
    { genre: 'MICROFICTION', label: 'Microrrelatos' },
  ] as const;
  readonly label = computed(() => this.options.find(item => item.genre === this.genre())?.label ?? 'Todo');
  private readonly filter = viewChild.required<ElementRef<HTMLDetailsElement>>('filter');

  closeOutside(event: Event): void {
    const filter = this.filter().nativeElement;
    if (filter.open && !filter.contains(event.target as Node)) filter.open = false;
  }
}
