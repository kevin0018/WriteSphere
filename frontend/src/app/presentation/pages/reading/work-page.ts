import { Component, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { PublicResult, PublicWork } from '../../../post/application/public-works';
import { genreLabels } from '../../../post/application/works';
import { WorkText } from '../../components/layout/work-text';
import { BookmarkButton } from './bookmark-button';
import { CollectionPicker } from './collection-picker';
import { Comments } from './comments';
import { PublicError } from './public-error';
import { ReportForm } from './report-form';
import { SocialToggle } from './social-toggle';
import { SessionState } from '../../../user/application/session';

@Component({
  imports: [SocialToggle, Comments, CollectionPicker, RouterLink, WorkText, BookmarkButton, PublicError, ReportForm],
  template: `
    @if (result().value; as work) {
      <div class="column reading-page">
        <a class="editor-back" routerLink="/"><span aria-hidden="true">←</span> Portada</a>
        <article class="reading">
          <header>
            <p class="genre">{{ genres[work.genre] }}</p>
            <h1>{{ work.title }}</h1>
            <a class="byline" [routerLink]="['/autores', work.authorId]">{{ work.penName }}</a>
          </header>
          <app-work-text [body]="work.body" />
          @if (session.account().penName) {
            <div class="reading-actions">
              @for (id of [work.id]; track id) {
                <div class="toolbar">
                  <app-bookmark-button [id]="id" />
                  <app-social-toggle [path]="'/likes/' + id" action="Me gusta" undo="Quitar Me gusta" />
                  <app-social-toggle [path]="'/reposts/' + id" action="Compartir en mi perfil" undo="Quitar de mi perfil" />
                </div>
                <app-collection-picker [id]="id" />
                <app-report-form [id]="id" />
              }
            </div>
          }
        </article>
        @for (id of [work.id]; track id) { <app-comments [id]="id" /> }
      </div>
    } @else { <app-public-error [status]="result().status" /> }
  `,
})
export class WorkPageComponent {
  readonly result = input.required<PublicResult<PublicWork>>();
  readonly genres = genreLabels;
  readonly session = inject(SessionState);
  private readonly title = inject(Title);

  constructor() {
    effect(() => {
      const result = this.result();
      this.title.setTitle((result.value?.title ?? 'Obra no disponible') + ' · WriteSphere');
    });
  }
}
