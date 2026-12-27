import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { nextPage, Profile, PublicResult, PublicSummary } from '../../../post/application/public-works';
import { ReadingIndex } from './reading-index';
import { PublicError } from './public-error';
import { SessionState } from '../../../user/application/session';
import { SocialToggle } from './social-toggle';
import { WorkCard } from './work-card';

@Component({
  imports: [SocialToggle, ReadingIndex, RouterLink, WorkCard, PublicError],
  styles: `
    .shared-heading { margin-block: 2rem 1rem; }
    .toolbar { margin-block-start: .75rem; }
  `,
  template: `
    @if (profile().value; as author) {
      <section class="column author-profile">
        <header class="author-heading">
          <div>
            <h1>{{ author.penName }}</h1>
            @if (session.account().penName && session.account().penName !== author.penName) {
              @for (id of [author.id]; track id) {
                <div class="toolbar">
                  <app-social-toggle [path]="'/following/' + id" action="Seguir" undo="Dejar de seguir" />
                  <a routerLink="/estanteria/siguiendo">Ver a quién sigo</a>
                </div>
              }
            }
          </div>
          @if (author.works.items.length || shared().length) {
            <app-reading-index [works]="author.works.items" [shared]="shared()"
              [label]="author.works.items.length ? 'Obras publicadas' : 'Obras compartidas'" />
          }
        </header>
        @for (work of author.works.items; track work.id) {
          <app-work-card [work]="work" />
        } @empty { <p class="empty">Este perfil todavía no tiene obras propias publicadas.</p> }
        <nav class="pagination" aria-label="Páginas de obras">
          @if (before()) { <a [routerLink]="['/autores', author.id]">Últimas publicaciones</a> }
          @if (author.works.next; as next) {
            <a [routerLink]="['/autores', author.id]" [queryParams]="pageParams(next)">Obras anteriores →</a>
          }
        </nav>
        @if (shared().length) {
          <h2 class="shared-heading">Obras compartidas</h2>
          @for (work of shared(); track work.id) {
            <app-work-card [work]="work" prefix="compartida-" />
          }
        } @else if (reposts()?.status === 503) {
          <p class="error" role="alert">No se pudieron cargar las obras compartidas.</p>
        }
      </section>
    } @else { <app-public-error [status]="profile().status" /> }
  `,
})
export class ProfilePage {
  readonly session = inject(SessionState);
  readonly profile = input.required<PublicResult<Profile>>();
  readonly reposts = input<PublicResult<PublicSummary[]>>();
  readonly before = input<string>();
  readonly shared = computed(() => this.before() ? [] : this.reposts()?.value ?? []);
  readonly pageParams = nextPage;
}
