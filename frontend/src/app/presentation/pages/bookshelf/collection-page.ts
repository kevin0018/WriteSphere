import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicResult, SharedCollection } from '../../../post/application/public-works';
import { PublicError } from '../reading/public-error';
import { WorkCard } from '../reading/work-card';

@Component({
  imports: [RouterLink, PublicError, WorkCard],
  template: `
    @if (collection().value; as selection) {
      <section class="column bookshelf">
        <p class="genre">Colección pública</p>
        <header class="atlas-heading">
          <h1>{{ selection.name }}</h1>
          <a class="byline" [routerLink]="['/autores', selection.ownerId]">Selección de {{ selection.penName }}</a>
        </header>
        @for (work of selection.works; track work.id) {
          <app-work-card [work]="work" />
        } @empty { <p class="empty">Esta colección aún no tiene obras disponibles.</p> }
      </section>
    } @else { <app-public-error [status]="collection().status" /> }
  `,
})
export class CollectionPage {
  readonly collection = input.required<PublicResult<SharedCollection>>();
}
