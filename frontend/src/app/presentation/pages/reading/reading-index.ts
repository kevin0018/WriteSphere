import { ViewportScroller } from '@angular/common';
import { afterRenderEffect, ChangeDetectorRef, Component, computed, DOCUMENT, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, NavigationSkipped, NavigationSkippedCode, Router, RouterLink, Scroll } from '@angular/router';
import { PublicSummary } from '../../../post/application/public-works';

type IndexEntry = Pick<PublicSummary, 'id' | 'title' | 'penName'>;

@Component({
  selector: 'app-reading-index',
  imports: [RouterLink],
  template: `
    <button class="index-toggle" type="button" popovertarget="reading-index">
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13" /></svg>
      Índice
    </button>
    <nav id="reading-index" class="reading-index" popover="auto" #panel
      [attr.aria-label]="label()" (toggle)="open.set(panel.matches(':popover-open'))">
      <header>
        <p class="genre">{{ label() }}</p>
        <button type="button" aria-label="Cerrar índice" popovertarget="reading-index" popovertargetaction="hide">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5l14 14M5 19 19 5" /></svg>
        </button>
      </header>
      <div class="index-entries" #entries>
        @for (entry of contents(); track entry.fragment) {
          @if (entry.section) { <p class="genre">{{ entry.section }}</p> }
          <a [routerLink]="[]" queryParamsHandling="preserve" [fragment]="entry.fragment" scroll="manual"
            [attr.aria-current]="open() && active() === $index ? 'location' : null">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 4v10h17m-5-5 5 5-5 5" /></svg>
            <span>{{ entry.work.title }}</span>
            <small>{{ entry.work.penName }}</small>
          </a>
        }
      </div>
    </nav>
  `,
})
export class ReadingIndex {
  readonly works = input.required<IndexEntry[]>();
  readonly label = input.required<string>();
  readonly shared = input<IndexEntry[]>([]);
  readonly open = signal(false);
  readonly active = signal(0);
  readonly contents = computed(() => [
    ...this.works().map(work => ({ fragment: 'obra-' + work.id, work, section: '' })),
    ...this.shared().map((work, i) => ({
      fragment: 'compartida-' + work.id, work,
      section: i === 0 && this.works().length ? 'Obras compartidas' : '',
    })),
  ]);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly entries = viewChild.required<ElementRef<HTMLElement>>('entries');
  private readonly document = inject(DOCUMENT);
  private readonly changes = inject(ChangeDetectorRef);

  constructor() {
    const route = inject(ActivatedRoute);
    const scroller = inject(ViewportScroller);
    const router = inject(Router);
    // Finish each jump before the next navigation records this history entry's position.
    router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      const restored = event instanceof Scroll && event.position && event.anchor === route.snapshot.fragment;
      const repeated = event instanceof NavigationSkipped && event.code === NavigationSkippedCode.IgnoredSameUrlNavigation;
      const jump = (event instanceof NavigationEnd || repeated) && router.currentNavigation()?.extras.scroll === 'manual';
      if (!restored && !jump) return;
      const fragment = route.snapshot.fragment;
      const position = this.contents().findIndex(entry => entry.fragment === fragment);
      if (!fragment || position < 0) return;
      if (restored) {
        const target = this.document.getElementById(fragment);
        const content = this.document.getElementById('contenido');
        if (!target || !content || !event.position) return;
        const top = target.getBoundingClientRect().top - content.getBoundingClientRect().top
          + scroller.getScrollPosition()[1] - event.position[1];
        if (top < -1 || top >= content.clientHeight) return;
        target.focus({ preventScroll: true });
      } else {
        this.panel().nativeElement.hidePopover();
        scroller.scrollToAnchor(fragment);
      }
      this.active.set(position);
      if (this.open()) this.changes.detectChanges();
    });

    afterRenderEffect((cleanup) => {
      const view = this.document.defaultView;
      const content = this.document.getElementById('contenido');
      if (!view || !content || !this.open()) return;
      const targets = this.contents().map(({ fragment }) => this.document.getElementById(fragment));
      const list = this.entries().nativeElement;
      const links = list.querySelectorAll('a');
      const update = () => {
        if (!links.length) return;
        const top = scroller.getScrollPosition()[1];
        const origin = content.getBoundingClientRect().top;
        const atEnd = top + content.clientHeight >= content.scrollHeight - 1;
        const threshold = origin + Math.min(160, content.clientHeight * .25);
        let position = top > 0 ? targets.length - 1 : 0;
        while (!atEnd && position > 0) {
          const target = targets[position];
          if (target && target.getBoundingClientRect().top <= threshold) break;
          position--;
        }
        if (atEnd) {
          const anchor = targets.findIndex(target => target?.id === route.snapshot.fragment);
          if (anchor >= 0 && targets[anchor]!.getBoundingClientRect().top >= origin - 1) position = anchor;
        }
        this.active.set(position);
        if (list.contains(this.document.activeElement)) return;
        const link = links[position];
        if (link.offsetTop < list.scrollTop || link.offsetTop + link.offsetHeight > list.scrollTop + list.clientHeight) {
          list.scrollTop = link.offsetTop - list.clientHeight / 3;
        }
      };
      const focus = () => {
        const element = this.document.activeElement;
        if (element?.matches('a, button, input') && !this.panel().nativeElement.contains(element)) {
          this.panel().nativeElement.hidePopover();
        } else {
          update();
        }
      };
      update();
      content.addEventListener('scroll', update, { passive: true });
      view.addEventListener('resize', update);
      view.addEventListener('focusin', focus);
      cleanup(() => {
        content.removeEventListener('scroll', update);
        view.removeEventListener('resize', update);
        view.removeEventListener('focusin', focus);
      });
    });
  }
}
