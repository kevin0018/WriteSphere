import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, apiMessage } from '../../../shared/infrastructure/api';
import { SessionState } from '../../../user/application/session';
import { ReportForm } from './report-form';

interface WorkComment {
  id: string;
  authorId: string;
  penName: string;
  body: string;
  createdAt: string;
}

@Component({
  selector: 'app-comments',
  imports: [FormsModule, RouterLink, ReportForm],
  template: `
    <section class="reading-actions" aria-label="Comentarios">
      <h2>Comentarios</h2>
      @if (session.account().penName) {
        <form class="form-stack" (ngSubmit)="post()">
          <label>Tu comentario
            <textarea name="body" rows="3" required maxlength="2000" [(ngModel)]="body" [disabled]="busy()"></textarea>
          </label>
          <button class="secondary" [disabled]="busy() || !body.trim() || !comments()">Publicar comentario</button>
        </form>
      } @else { <p><a routerLink="/entrar">Inicia sesión</a> para comentar.</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @if (comments(); as items) {
        @for (comment of items; track comment.id) {
          <article class="work-card">
            <a class="byline" [routerLink]="['/autores', comment.authorId]">{{ comment.penName }}</a>
            <p class="excerpt">{{ comment.body }}</p>
            @if (session.account().penName === comment.penName) {
              <button class="text-button" [disabled]="busy()" (click)="remove(comment)">Eliminar comentario</button>
            } @else if (session.account().penName) {
              <app-report-form [id]="id()" [comment]="comment.id" />
            }
          </article>
        } @empty { <p class="atlas-meta">Todavía no hay comentarios.</p> }
      } @else if (!error()) { <p role="status">Cargando comentarios…</p> }
    </section>
  `,
  styles: `
    section { max-width: 43rem; margin-inline: auto; margin-block-start: 3rem; }
    .excerpt { white-space: pre-wrap; }
    .byline { overflow-wrap: anywhere; }
  `,
})
export class Comments {
  readonly id = input.required<string>();
  readonly session = inject(SessionState);
  private readonly api = inject(Api);
  readonly comments = signal<WorkComment[] | null>(null);
  readonly error = signal('');
  readonly busy = signal(false);
  body = '';

  async ngOnInit() {
    try {
      this.comments.set(await this.api.get<WorkComment[]>('/public/works/' + this.id() + '/comments'));
    } catch (error) {
      this.error.set(apiMessage(error));
    }
  }

  async post() {
    if (this.busy() || !this.body.trim() || !this.comments()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const comment = await this.api.mutate<WorkComment>('POST', '/works/' + this.id() + '/comments',
        { body: this.body });
      this.comments.update((items) => [comment, ...items!]);
      this.body = '';
    } catch (error) {
      this.error.set(apiMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  async remove(comment: WorkComment) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.mutate('DELETE', '/works/' + this.id() + '/comments/' + comment.id);
      this.comments.update((items) => items!.filter((item) => item !== comment));
    } catch (error) {
      this.error.set(apiMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
