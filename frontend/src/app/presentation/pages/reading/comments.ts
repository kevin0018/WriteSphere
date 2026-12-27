import { Component, computed, effect, ElementRef, inject, Injectable, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, apiMessage } from '../../../shared/infrastructure/api';
import { SessionState } from '../../../user/application/session';
import { AuthorAvatar } from '../../components/ui/author-avatar';
import { Icon } from '../../components/ui/icon';
import { ReportForm } from './report-form';

interface WorkComment {
  id: string;
  authorId: string;
  penName: string;
  body: string;
  createdAt: string;
}

class Draft {
  readonly body = signal('');
  readonly pending = signal<Promise<void> | null>(null);
  readonly error = signal('');
}

// Keep unsent text across route changes, but never across accounts or page reloads.
@Injectable({ providedIn: 'root' })
class CommentDrafts {
  private readonly session = inject(SessionState);
  private readonly drafts = new Map<string, Draft>();
  private owner: string | null = null;

  constructor() {
    effect(() => this.useAccount(this.session.account().penName));
  }

  forWork(id: string) {
    const reader = this.session.account().penName;
    this.useAccount(reader);
    if (!reader) return null;
    const draft = this.drafts.get(id) ?? new Draft();
    this.drafts.set(id, draft);
    return draft;
  }

  private useAccount(reader: string | null) {
    if (this.owner !== reader) {
      this.drafts.clear();
      this.owner = reader;
    }
  }
}

@Component({
  selector: 'app-comments',
  imports: [AuthorAvatar, Icon, RouterLink, ReportForm],
  styleUrl: './comments.css',
  template: `
    <section id="comentarios" tabindex="-1" class="conversation" aria-label="Comentarios" #thread (focus)="focusReply()">
      <h2>Conversación</h2>
      @if (draft(); as current) {
        <form class="reply" (submit)="$event.preventDefault(); post()">
          <textarea #field name="body" aria-label="Tu comentario" rows="1" required maxlength="2000"
            placeholder="Escribe un comentario…" [value]="current.body()" (input)="current.body.set(field.value)"
            (keydown)="shortcut($event)" [readOnly]="!!current.pending()"></textarea>
          <button type="submit" class="primary" aria-label="Publicar comentario" title="Publicar comentario"
            [disabled]="!!current.pending() || !current.body().trim() || !comments()">
            <app-icon name="send" />
          </button>
        </form>
        @if (current.error()) { <p class="error" role="alert">{{ current.error() }}</p> }
      } @else { <p><a routerLink="/entrar">Inicia sesión</a> para comentar.</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @if (comments(); as items) {
        @for (comment of items; track comment.id) {
          <article class="response">
            <app-author-avatar [authorId]="comment.authorId" />
            <div>
              <a class="who" [routerLink]="['/autores', comment.authorId]">{{ comment.penName }}</a>
              <p>{{ comment.body }}</p>
              @for (reader of [session.account().penName]; track reader) {
                @if (reader === comment.penName) {
                  <button type="button" [disabled]="!!draft()?.pending()" (click)="remove(comment)">Eliminar comentario</button>
                } @else if (reader) {
                  <app-report-form [id]="id()" [comment]="comment.id" />
                }
              }
            </div>
          </article>
        } @empty { <p class="empty">Todavía no hay comentarios.</p> }
      } @else if (!error()) { <p role="status">Cargando comentarios…</p> }
    </section>
  `,
})
export class Comments {
  readonly id = input.required<string>();
  readonly session = inject(SessionState);
  private readonly api = inject(Api);
  private readonly drafts = inject(CommentDrafts);
  private readonly field = viewChild<ElementRef<HTMLTextAreaElement>>('field');
  private readonly thread = viewChild.required<ElementRef<HTMLElement>>('thread');
  readonly comments = signal<WorkComment[] | null>(null);
  readonly error = signal('');
  readonly draft = computed(() => this.drafts.forWork(this.id()));

  async ngOnInit() {
    // When reopening a work mid-submit, fetch once after the server has committed the change.
    const pending = this.draft()?.pending();
    if (pending) await pending;
    try {
      this.comments.set(await this.api.get<WorkComment[]>('/public/works/' + this.id() + '/comments'));
    } catch (error) {
      this.error.set(apiMessage(error));
    }
  }

  focusReply() {
    this.field()?.nativeElement.focus({ preventScroll: true });
  }

  focus(event: MouseEvent) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const target = this.field()?.nativeElement ?? this.thread().nativeElement;
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: 'nearest' });
  }

  shortcut(event: KeyboardEvent) {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.isComposing) return;
    event.preventDefault();
    if (!event.repeat) this.post();
  }

  post() {
    const draft = this.draft();
    const body = draft?.body();
    if (!draft || !body?.trim() || !this.comments()) return;
    return this.mutate(draft, async () => {
      const comment = await this.api.mutate<WorkComment>('POST', '/works/' + this.id() + '/comments', { body });
      this.comments.update(items => [comment, ...items!]);
      if (draft.body() === body) draft.body.set('');
    });
  }

  remove(comment: WorkComment) {
    const draft = this.draft();
    if (!draft || this.session.account().penName !== comment.penName) return;
    return this.mutate(draft, async () => {
      await this.api.mutate('DELETE', '/works/' + this.id() + '/comments/' + comment.id);
      this.comments.update(items => items!.filter(item => item.id !== comment.id));
    });
  }

  private mutate(draft: Draft, action: () => Promise<void>) {
    if (draft.pending()) return;
    draft.error.set('');
    const request = action().catch((error: unknown) => draft.error.set(apiMessage(error)))
      .finally(() => draft.pending.set(null));
    draft.pending.set(request);
    return request;
  }
}
