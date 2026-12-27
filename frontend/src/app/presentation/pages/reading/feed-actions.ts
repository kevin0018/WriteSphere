import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { Api, apiMessage } from '../../../shared/infrastructure/api';
import { SessionState } from '../../../user/application/session';

type Kind = 'following' | 'likes' | 'reposts' | 'bookshelf';
interface Entry { id: string; penName: string; }
type Memberships = Partial<Record<Kind, ReadonlyMap<string, string>>>;

// One instance per feed, shared across every appearance of an author or work.
@Injectable()
export class FeedActions {
  private readonly api = inject(Api);
  private readonly account = inject(SessionState).account;
  readonly reader = computed(() => this.account().penName);
  private readonly memberships = signal<Memberships>({});
  private readonly pending = signal(new Set<string>());
  private readonly refresh = signal(0);
  readonly error = signal('');
  readonly authors = computed(() => this.memberships().following);
  readonly retryable = signal(false);

  constructor() {
    effect((cleanup) => {
      const account = this.account();
      this.refresh();
      this.memberships.set({});
      this.error.set('');
      this.retryable.set(false);
      this.pending.set(new Set());
      if (!account.penName) return;

      let current = true;
      cleanup(() => { current = false; });
      // These collections have distinct response shapes. Keep only the membership
      // data and avoid requesting three work statuses and a follow per card.
      const load = async (kind: Kind) => {
        try {
          const entries = kind === 'reposts'
            ? (await this.api.get<{ works: Entry[] }>('/reposts')).works
            : await this.api.get<Entry[]>('/' + kind);
          if (!current || account !== this.account()) return;
          const values = new Map(entries.map(({ id, penName }) => [id, penName]));
          this.memberships.update(all => ({ ...all, [kind]: values }));
        } catch (error) {
          if (!current || account !== this.account()) return;
          this.retryable.set(true);
          this.error.set(apiMessage(error));
        }
      };
      void load('following');
      void load('likes');
      void load('reposts');
      void load('bookshelf');
    });
  }

  active(kind: Kind, id: string): boolean | null {
    return this.memberships()[kind]?.has(id) ?? null;
  }

  disabled(kind: Kind, id: string): boolean {
    return this.active(kind, id) === null || this.pending().has(kind + '/' + id);
  }

  retry(): void {
    if (!this.pending().size) this.refresh.update(value => value + 1);
  }

  async toggle(kind: Kind, entry: Entry): Promise<void> {
    const { id, penName } = entry;
    const account = this.account();
    if (!account.penName || (kind === 'following' && account.penName === penName) || this.disabled(kind, id)) return;
    const key = kind + '/' + id;
    const active = this.active(kind, id);
    this.pending.update(keys => new Set(keys).add(key));
    if (!this.retryable()) this.error.set('');
    try {
      await this.api.mutate(active ? 'DELETE' : 'PUT', '/' + key);
      if (account !== this.account()) return;
      this.memberships.update(all => {
        const updated = new Map(all[kind]);
        if (active) updated.delete(id);
        else updated.set(id, penName);
        return { ...all, [kind]: updated };
      });
    } catch (error) {
      if (account === this.account()) this.error.set(apiMessage(error));
    } finally {
      if (account === this.account()) {
        this.pending.update(keys => {
          const remaining = new Set(keys);
          remaining.delete(key);
          return remaining;
        });
      }
    }
  }
}
