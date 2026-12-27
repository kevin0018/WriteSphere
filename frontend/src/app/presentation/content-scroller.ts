import { ViewportScroller } from '@angular/common';
import { DOCUMENT, inject, Injectable } from '@angular/core';

// Router history, fragments and deferred shelf entries all share the same scroll host.
@Injectable()
export class ContentScroller extends ViewportScroller {
  private readonly document = inject(DOCUMENT);
  private offset: () => [number, number] = () => [0, 0];

  private get content(): HTMLElement | null {
    return this.document.getElementById('contenido');
  }

  setOffset(offset: [number, number] | (() => [number, number])): void {
    this.offset = typeof offset === 'function' ? offset : () => offset;
  }

  getScrollPosition(): [number, number] {
    const view = this.content;
    return [view?.scrollLeft ?? 0, view?.scrollTop ?? 0];
  }

  scrollToPosition([left, top]: [number, number], options?: ScrollOptions): void {
    this.content?.scrollTo?.({ ...options, left, top });
  }

  scrollToAnchor(anchor: string, options?: ScrollOptions): void {
    const target = this.document.getElementById(anchor);
    const view = this.content;
    if (!view || !target || !view.contains(target)) return;
    target.scrollIntoView?.({ ...options, block: 'start' });
    const [x, y] = this.offset();
    if (x || y) view.scrollBy(-x, -y);
    target.focus?.({ preventScroll: true });
  }

  setHistoryScrollRestoration(value: ScrollRestoration): void {
    const history = this.document.defaultView?.history;
    if (history && 'scrollRestoration' in history) history.scrollRestoration = value;
  }
}
