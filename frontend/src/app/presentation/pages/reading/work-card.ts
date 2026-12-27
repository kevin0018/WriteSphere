import { ViewportScroller } from '@angular/common';
import { afterNextRender, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PublicSummary } from '../../../post/application/public-works';
import { genreLabels } from '../../../post/application/works';
import { AuthorAvatar } from '../../components/ui/author-avatar';
import { Icon } from '../../components/ui/icon';
import { CollectionPicker } from './collection-picker';
import { FeedActions } from './feed-actions';
import { PublicationTime } from './publication-time';

@Component({
  selector: 'app-work-card',
  imports: [AuthorAvatar, CollectionPicker, Icon, PublicationTime, RouterLink],
  styleUrl: './work-card.css',
  template: `
    @let entry = work();
    <article [id]="fragment()" tabindex="-1" [attr.aria-labelledby]="fragment() + '-title'" (click)="openCard($event)">
      <a class="portrait" [routerLink]="['/autores', entry.authorId]" tabindex="-1" aria-hidden="true">
        <app-author-avatar [authorId]="entry.authorId" />
      </a>
      <header>
        <a class="byline" [routerLink]="['/autores', entry.authorId]">{{ entry.penName }}</a>
        <div class="info">
          <app-publication-time [publishedAt]="entry.publishedAt" />
          <span>{{ genres[entry.genre] }}</span>
        </div>
        @if (actions; as feed) {
          @if (!feed.reader()) {
            <a class="follow" routerLink="/entrar" [attr.aria-label]="'Inicia sesión para seguir a ' + entry.penName">
              <app-icon name="plus" />Seguir
            </a>
          } @else if (feed.reader() !== entry.penName) {
            @let followed = feed.active('following', entry.authorId);
            <button type="button" class="follow" [attr.aria-pressed]="followed"
              [attr.aria-label]="(followed ? 'Dejar de seguir a ' : 'Seguir a ') + entry.penName"
              [disabled]="feed.disabled('following', entry.authorId)"
              (click)="feed.toggle('following', { id: entry.authorId, penName: entry.penName })">
              <app-icon [name]="followed ? 'check' : 'plus'" />{{ followed ? 'Siguiendo' : 'Seguir' }}
            </button>
          }
        }
      </header>
      <div class="copy">
        <h2 [id]="fragment() + '-title'">
          <a [state]="state()" [routerLink]="['/obras', entry.id]">{{ entry.title }}</a>
        </h2>
        @if (excerpt()) {
          <p class="sample" [class.verse]="entry.genre === 'POEM'">{{ excerpt() }}</p>
        }
        <div class="controls">
          @if (actions; as feed) {
            @for (control of controls; track control.kind) {
              @if (feed.reader()) {
                @let active = feed.active(control.kind, entry.id);
                <button class="action" type="button" [attr.data-action]="control.kind"
                  [disabled]="feed.disabled(control.kind, entry.id)" [attr.aria-pressed]="active"
                  [attr.aria-label]="active ? control.undo : control.label" [title]="active ? control.undo : control.label"
                  (click)="feed.toggle(control.kind, entry)">
                  <app-icon [name]="control.icon" />
                  @if (active && control.kind === 'reposts') { <app-icon class="confirmed" name="check" /> }
                </button>
              } @else {
                <a class="action" routerLink="/entrar" [title]="control.login" [attr.aria-label]="control.login">
                  <app-icon [name]="control.icon" />
                </a>
              }
              @if ($first) {
                <a class="action" [routerLink]="['/obras', entry.id]" fragment="comentarios" [state]="state()"
                  [attr.aria-label]="'Comentarios de ' + entry.title" title="Comentarios"><app-icon name="comment" /></a>
              }
            }
            @if (feed.reader(); as reader) {
              @for (account of [reader]; track account) {
                <app-collection-picker [id]="entry.id" />
              }
            } @else {
              <a class="action" routerLink="/entrar" aria-label="Inicia sesión para añadir a una colección"
                title="Inicia sesión para añadir a una colección"><app-icon name="collection" /></a>
            }
          }
          <ng-content />
          <a class="work-read-link" [state]="state()" [routerLink]="['/obras', entry.id]"
            [attr.aria-label]="'Leer obra: ' + entry.title">{{ truncated() ? 'Leer más' : 'Leer' }}
            <app-icon name="back" />
          </a>
        </div>
      </div>
    </article>
  `,
})
export class WorkCard {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly query = toSignal(this.route.queryParams);
  readonly actions = inject(FeedActions, { optional: true });
  readonly prefix = input('obra-');
  readonly work = input.required<PublicSummary>();
  readonly genres = genreLabels;
  readonly controls = [
    { kind: 'likes', icon: 'heart', label: 'Me gusta', undo: 'Quitar Me gusta', login: 'Inicia sesión para indicar que te gusta' },
    { kind: 'reposts', icon: 'repost', label: 'Compartir en mi perfil', undo: 'Quitar de mi perfil', login: 'Inicia sesión para compartir en tu perfil' },
    { kind: 'bookshelf', icon: 'bookmark', label: 'Guardar en mi estantería', undo: 'Quitar de mi estantería', login: 'Inicia sesión para guardar en tu estantería' },
  ] as const;
  readonly excerpt = computed(() => {
    const { genre, excerpt } = this.work();
    if (genre !== 'POEM') return excerpt;
    const lines = excerpt.split('\n');
    return lines.length > 6 ? lines.slice(0, 6).join('\n').trimEnd() : excerpt;
  });
  readonly truncated = computed(() => this.excerpt() !== this.work().excerpt || this.excerpt().endsWith('…'));
  readonly fragment = computed(() => this.prefix() + this.work().id);
  readonly state = computed(() => ({
    fromList: this.router.serializeUrl(this.router.createUrlTree([], {
      relativeTo: this.route, queryParams: this.query(), fragment: this.fragment(),
    })),
  }));

  constructor() {
    // Private shelf cards arrive after the router has already tried to restore the anchor.
    const snapshot = this.route.snapshot;
    if (snapshot.url[0]?.path === 'estanteria' && snapshot.fragment) {
      const scroller = inject(ViewportScroller);
      afterNextRender(() => {
        if (this.route.snapshot.fragment === this.fragment()) scroller.scrollToAnchor(this.fragment());
      });
    }
  }

  openCard(event: MouseEvent): void {
    // Leave native links, projected controls and text selection to the browser.
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest('a, button, input, textarea, select, summary, dialog, [contenteditable]')) return;
    if (target.ownerDocument.getSelection()?.isCollapsed === false) return;
    void this.router.navigate(['/obras', this.work().id], { state: this.state() });
  }
}
