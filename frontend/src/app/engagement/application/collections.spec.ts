import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SessionState } from '../../user/application/session';
import { CollectionState } from './collections';

it('keeps confirmations across views and discards stale additions after a reader change', () => {
  const account = signal<{ penName: string | null }>({ penName: 'Sol' });
  TestBed.configureTestingModule({ providers: [{ provide: SessionState, useValue: { account } }] });
  const selections = TestBed.inject(CollectionState).selections;
  const sol = selections()!;
  sol.add('mar', 'poema');
  sol.add('mar', 'poema');
  sol.add('cielo', 'poema');
  account.set({ penName: 'Sol' });
  expect(selections()!.containing('poema')).toEqual(new Set(['mar', 'cielo']));
  sol.reconcile([{ id: 'mar', name: 'Mar', shared: false }]);
  expect(sol.containing('poema')).toEqual(new Set(['mar']));
  sol.replace('mar', [{ id: 'otra' }]);
  expect(sol.containing('poema').size).toBe(0);
  account.set({ penName: 'Luna' });
  sol.add('cielo', 'poema');
  expect(selections()!.containing('poema').size).toBe(0);
  account.set({ penName: null });
  expect(selections()).toBeNull();
});
