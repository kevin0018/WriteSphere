import { Component, input } from '@angular/core';

const paths: Record<string, string> = {
  home: 'M3 10.1 12 3l9 7.1V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15.5 15.5l5 5',
  write: 'm14.8 5.2 4 4M3 21l4.8-1 13-13a1.65 1.65 0 0 0 0-2.3l-1.5-1.5a1.65 1.65 0 0 0-2.3 0l-13 13Z',
  heart: 'M12 20.6 3.9 13A5.55 5.55 0 0 1 12 5.4 5.55 5.55 0 0 1 20.1 13Z',
  comment: 'M21 11.6c0 4.7-4 8.15-9 8.15-1.46 0-2.8-.24-4.1-.79L3 20.75l1.58-4.57A7.56 7.56 0 0 1 3 11.6c0-4.7 4-8.1 9-8.1s9 3.4 9 8.1Z',
  repost: 'm2 8 3.5-3.5L9 8M5.5 5v10a3 3 0 0 0 3 3H12m10-2-3.5 3.5L15 16m3.5 3V9a3 3 0 0 0-3-3H12',
  bookmark: 'M5.5 21V4A1.5 1.5 0 0 1 7 2.5h10A1.5 1.5 0 0 1 18.5 4v17L12 16.6Z',
  collection: 'M3 4v16M7 4v16M11 4v16M15.5 4.4 21 19.6',
  moon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M5 5l1.5 1.5m11 11L19 19M2 12h2m16 0h2M5 19l1.5-1.5m11-11L19 5',
  back: 'M21 12H3m7-7-7 7 7 7',
  close: 'M5 5l14 14M5 19 19 5',
  more: 'M5 12h.1m6.9 0h.1m6.9 0h.1',
  profile: 'M16 7.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 20a8 6 0 0 1 16 0',
  bell: 'M5.4 10A6.6 6.6 0 0 1 12 3a6.6 6.6 0 0 1 6.6 7c0 3.5.7 5.4 2.4 7.5H3c1.7-2.1 2.4-4 2.4-7.5ZM10 20.5q2 2 4 0',
  send: 'm3 4 18 8-18 8 2-8ZM5 12h16',
  check: 'm4 12 5 5L20 6',
  plus: 'M4 12h16M12 4v16',
  menu: 'M3 6h18M3 12h18M3 18h18',
  chevron: 'M9 5l7 7-7 7',
  flag: 'M5 22V3m0 1c6-5 8 4 15 0v11c-7 4-9-5-15 0',
  logout: 'M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5',
  key: 'M13 11a5 5 0 1 0-3-3L2 16v5h5v-3h3v-4Z',
  shield: 'M12 2 3 6v5q1 7 9 11 8-4 9-11V6Z',
};

@Component({
  selector: 'app-icon',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"
      [attr.stroke-width]="name() === 'more' ? 3.2 : 1.75" focusable="false">
      <path [attr.d]="paths[name()]" />
    </svg>
  `,
  styles: `
    :host { display: inline-flex; width: 1em; height: 1em; flex: none; }
    svg { width: 100%; height: 100%; fill: var(--icon-fill, none); }
    :host(.filled) svg { fill: currentColor; }
  `,
})
export class Icon {
  readonly name = input.required<string>();
  protected readonly paths = paths;
}
