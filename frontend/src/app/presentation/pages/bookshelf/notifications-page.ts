import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, apiMessage } from '../../../shared/infrastructure/api';
import { ShelfNav } from './shelf-nav';

interface Notice {
  id: string;
  workId: string;
  title: string;
  authorId: string;
  penName: string;
  publishedAt: string;
  read: boolean;
}

@Component({
  imports: [RouterLink, ShelfNav],
  template: `
    <section class="column">
      <app-shelf-nav />
      <h1>Avisos</h1>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @if (notices(); as list) {
        @for (notice of list; track notice.id) {
          <article class="work-card">
            <p class="genre">{{ notice.read ? 'Leído' : 'Nuevo' }}
              · <time [attr.datetime]="notice.publishedAt">{{ date.format(timestamp(notice.publishedAt)) }}</time>
            </p>
            <h2><a [routerLink]="['/obras', notice.workId]">{{ notice.title }}</a></h2>
            <div class="toolbar">
              <a class="byline" [routerLink]="['/autores', notice.authorId]">{{ notice.penName }}</a>
              @if (!notice.read) {
                <button class="text-button" [disabled]="busy()" (click)="read(notice)">Marcar como leído</button>
              }
            </div>
          </article>
        } @empty {
          <p>Cuando publiquen los <a routerLink="/estanteria/siguiendo">autores que sigues</a>,
            verás sus nuevas obras aquí.</p>
        }
      } @else if (!error()) { <p role="status">Cargando avisos…</p> }
    </section>
  `,
})
export class NotificationsPage {
  private readonly api = inject(Api);
  readonly notices = signal<Notice[] | null>(null);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly date = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });
  readonly timestamp = Date.parse;

  constructor() {
    this.api.get<Notice[]>('/notifications').then(this.notices.set)
      .catch((error: unknown) => this.error.set(apiMessage(error)));
  }

  async read(notice: Notice) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.mutate('PUT', '/notifications/' + notice.id + '/read');
      this.notices.update((list) => list!.map((item) => item === notice ? { ...item, read: true } : item));
    } catch (error) {
      this.error.set(apiMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
