import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-shelf-nav',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav aria-label="Mi estantería">
      <a routerLink="/estanteria" routerLinkActive="is-current" [routerLinkActiveOptions]="{ exact: true }"
        ariaCurrentWhenActive="page">Guardados</a>
      <a routerLink="/estanteria/colecciones" routerLinkActive="is-current"
        ariaCurrentWhenActive="page">Colecciones</a>
      <a routerLink="/estanteria/siguiendo" routerLinkActive="is-current" ariaCurrentWhenActive="page">Siguiendo</a>
      <a routerLink="/estanteria/avisos" routerLinkActive="is-current" ariaCurrentWhenActive="page">Avisos</a>
      <a routerLink="/estanteria/me-gusta" routerLinkActive="is-current" ariaCurrentWhenActive="page">Me gusta</a>
      <a routerLink="/estanteria/compartidas" routerLinkActive="is-current" ariaCurrentWhenActive="page">Compartidas</a>
    </nav>
  `,
  styles: `
    nav { margin-bottom: 1.5rem; }
    .is-current { color: var(--ink); text-decoration: none; font-weight: 600; }
  `,
})
export class ShelfNav {}
