import { afterRenderEffect, Component, computed, effect, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PublicResult, PublicWork } from '../../../post/application/public-works';
import { genreLabels } from '../../../post/application/works';
import { SessionState } from '../../../user/application/session';
import { AuthorAvatar } from '../../components/ui/author-avatar';
import { Icon } from '../../components/ui/icon';
import { BookmarkButton } from './bookmark-button';
import { CollectionPicker } from './collection-picker';
import { Comments } from './comments';
import { PublicError } from './public-error';
import { ReadingScene } from './reading-scene';
import { ReportForm } from './report-form';
import { SocialToggle } from './social-toggle';
import { PublicationTime } from './publication-time';

@Component({
  imports: [
    AuthorAvatar, BookmarkButton, CollectionPicker, Comments, Icon, PublicationTime, PublicError,
    ReadingScene, ReportForm, RouterLink, SocialToggle,
  ],
  templateUrl: './work-page.html',
  styleUrls: ['./reading-controls.css', './work-page.css'],
  host: { '(document:keydown.escape)': 'escape($event)' },
})
export class WorkPageComponent {
  readonly result = input.required<PublicResult<PublicWork>>();
  readonly reader = computed(() => this.session.account().penName);
  readonly genres = genreLabels;
  readonly pinned = signal(false);
  private readonly session = inject(SessionState);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly bar = viewChild<ElementRef<HTMLElement>>('bar');
  readonly state = computed(() => this.router.lastSuccessfulNavigation()?.extras.state);
  readonly back = computed(() => {
    const source = this.state()?.['fromList'];
    const fallback = { url: this.router.parseUrl('/'), label: 'Portada' };
    const id = this.result().value?.id;
    if (!id || typeof source !== 'string' || !source.startsWith('/') || source.startsWith('//')) return fallback;
    const url = this.router.parseUrl(source);
    if (url.fragment !== 'obra-' + id && url.fragment !== 'compartida-' + id) return fallback;
    const segments = url.root.children['primary']?.segments ?? [];
    switch (segments[0]?.path) {
      case undefined: return { url, label: 'Portada' };
      case 'autores': return segments.length === 2 ? { url, label: 'Perfil' } : fallback;
      case 'colecciones': return segments.length === 2 ? { url, label: 'Colección' } : fallback;
      case 'estanteria': return { url, label: 'Estantería' };
      default: return fallback;
    }
  });

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle((this.result().value?.title ?? 'Obra no disponible') + ' · WriteSphere'));

    afterRenderEffect(cleanup => {
      const bar = this.bar()?.nativeElement;
      const viewport = bar?.closest('main');
      if (!bar || !viewport) return;
      const update = () => this.pinned.set(bar.getBoundingClientRect().top <= viewport.getBoundingClientRect().top);
      update();
      viewport.addEventListener('scroll', update, { passive: true });
      cleanup(() => viewport.removeEventListener('scroll', update));
    });
    afterRenderEffect(() => {
      const heading = this.heading()?.nativeElement;
      if (!this.route.snapshot.fragment) heading?.focus({ preventScroll: true });
    });
  }

  escape(event: Event) {
    if (!(event instanceof KeyboardEvent) || event.defaultPrevented || event.repeat || !this.result().value) return;
    if (event.target instanceof Element &&
      event.target.closest('dialog, [popover], [popovertarget], details[open], input, textarea, select')) return;
    event.preventDefault();
    void this.router.navigateByUrl(this.back().url, { replaceUrl: true });
  }
}
