import { computed, inject, Injectable, signal } from '@angular/core';
import { SessionState } from '../../user/application/session';

export interface ReadingCollection {
  id: string;
  name: string;
  shared: boolean;
}

// Only remember confirmed selections in this tab. The collection list has no
// membership field, so loading a feed must not fan out into a request per list.
class ConfirmedSelections {
  private readonly works = signal<ReadonlyMap<string, ReadonlySet<string>>>(new Map());

  containing(work: string): Set<string> {
    const ids = new Set<string>();
    for (const [id, works] of this.works()) {
      if (works.has(work)) ids.add(id);
    }
    return ids;
  }

  add(id: string, work: string): void {
    this.works.update(all => new Map(all).set(id, new Set(all.get(id)).add(work)));
  }

  replace(id: string, works: { id: string }[]): void {
    this.works.update(all => new Map(all).set(id, new Set(works.map(work => work.id))));
  }

  reconcile(collections: ReadingCollection[]): void {
    const visible = new Set(collections.map(collection => collection.id));
    this.works.update(all => new Map([...all].filter(([id]) => visible.has(id))));
  }
}

@Injectable({ providedIn: 'root' })
export class CollectionState {
  private readonly session = inject(SessionState);
  private readonly reader = computed(() => this.session.account().penName);
  readonly selections = computed(() => this.reader() ? new ConfirmedSelections() : null);
}
