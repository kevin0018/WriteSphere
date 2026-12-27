import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-author-avatar',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 64 64" focusable="false">
      @switch (plate()) {
        @case (0) {
          <rect width="64" height="64" fill="#ffb687"/>
          <circle cx="18" cy="21" r="10" fill="#fff3cd"/>
          <path fill="#502738" d="m0 43 12-4 18 2 5-7 3-13h12l2 13 12 3v27H0Z"/>
          <path fill="#fff0c4" d="M39 22h7l3 15-12-1ZM39 13h8v6h-8Z"/>
          <path fill="#502738" d="M34 22v-3h18v3ZM36 13l7-7 7 7ZM38 13h2v6h-2ZM44 13h2v6h-2ZM47 13h2v6h-2ZM42 24h2v5h-2Z"/>
          <g stroke="#ffb687" stroke-width="2" fill="none">
          <path d="m2 47 20-2 14 3 19-4 6 .5M6 52l17-2 9 2m4 0 18-3m-43 8 13-2 16 3 18-5"/>
          </g>
          <path fill="#502738" d="M5 33q3-4 8-2 3-5 10-5-7 3-9 8-5-2-9-1ZM20 16q3-2 6 0 2-3 6-3-3 2-5 5-5-2-7-2Z"/>
        }
        @case (1) {
          <rect width="64" height="64" fill="#a7cae8"/>
          <path fill="#193459" d="M2 32 22 17l16-3 11 8 15 1v42H1ZM20 13 40 4 35 17Z"/>
          <path fill="#ffffda" d="M20 24 36 11l-2 19-16 5ZM36 31l4-16 11 18ZM14 38l40-4-7 7-25 3Z"/>
          <path stroke="#a7cae8" fill="none" stroke-width="2" d="M2 40l12 2M0 46l20 2m8 0 34-5M9 53l15 1 36-4m-33 9 25-3"/>
          <path fill="#193459" d="M3 19Q9 11 14 15 19 8 24 9L15 19ZM41 11q6-5 10-2l9-4-9 8Z"/>
        }
        @case (2) {
          <rect width="64" height="64" fill="#a6d9cd"/>
          <circle cx="35" cy="21" r="15" fill="#fff3ce"/>
          <path fill="#153d48" d="M0 43 24 28l18 4 22-12v44H0Z"/>
          <path fill="#a6d9cd" d="M1 48Q26 26 44 38q6 4 20-9v3Q53 45 39 39 28 34 1 51Zm7 7q22-21 35-11 8 3 21-6v3q-12 9-21 6Q30 36 8 58Zm8 4q16-14 25-9 7 5 17 0l-2 4q-9 3-17-1-8-4-22 9Z"/>
          <path fill="#153d48" d="M9 21q10-9 19-3 4-9 17-11-9 7-15 17-9-6-21-3ZM38 25q4-3 9-1 3-5 9-5-6 4-8 9-3-3-10-3Z"/>
        }
        @case (3) {
          <rect width="64" height="64" fill="#f3a5b2"/>
          <path fill="#502344" d="M8 62 12 8l6 2 2 18 9 2L38 8l1 24 21 5v27Z"/>
          <path fill="#ffe1c9" d="M1 43 16 22l16 21v19H1Zm30-14L46 8l16 22v35H31Z"/>
          <path fill="#502344" d="M8 43h6v7H8Zm10 0h6v7h-6ZM38 29h6v8h-6Zm10 0h6v8h-6ZM39 50q6-15 12 0v12H39ZM1 39l15-21 17 20v7L16 24 1 45ZM27 29 46 3l18 25v6L46 11 27 35Z"/>
          <path stroke="#502344" stroke-width="1.5" d="M16 57V28m-3 35 3-11 5 11M32 44h30M32 41h30"/>
        }
      }
    </svg>
  `,
  styles: `
    :host { display: block; flex: none; width: var(--avatar); height: var(--avatar); }
    svg { width: 100%; height: 100%; border-radius: 50%; }
  `,
})
export class AuthorAvatar {
  readonly authorId = input.required<string>();
  protected readonly plate = computed(() => {
    let value = 0;
    for (const char of this.authorId()) value = (31 * value + char.charCodeAt(0)) >>> 0;
    return (value >>> 16) % 4;
  });
}
