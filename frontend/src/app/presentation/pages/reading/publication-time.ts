import { afterNextRender, Component, computed, input, signal } from '@angular/core';

const dateFormat = new Intl.DateTimeFormat('es', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

@Component({
  selector: 'app-publication-time',
  template: '<time [attr.datetime]="publishedAt()" [attr.title]="date()">{{ label() }}</time>',
})
export class PublicationTime {
  readonly publishedAt = input.required<string>();
  readonly date = computed(() => dateFormat.format(new Date(this.publishedAt())));
  private readonly hydrated = signal(false);
  readonly label = computed(() => {
    // Render a stable UTC date on the server and during hydration.
    if (!this.hydrated()) return this.date();
    const minutes = Math.floor((Date.now() - Date.parse(this.publishedAt())) / 60_000);
    if (minutes < 1) return 'Ahora';
    if (minutes < 60) return minutes + ' min';
    if (minutes < 1440) return Math.floor(minutes / 60) + ' h';
    return this.date();
  });

  constructor() {
    afterNextRender(() => this.hydrated.set(true));
  }
}
