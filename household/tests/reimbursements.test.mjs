import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const requireModule = createRequire(import.meta.url);
const directory = path.dirname(fileURLToPath(import.meta.url));

function load(relative, mocks = {}) {
  const filename = path.join(directory, '..', relative);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const loadedModule = { exports: {} };
  new Function('require', 'module', 'exports', source)(
    (name) => name in mocks ? mocks[name] : requireModule(name), loadedModule, loadedModule.exports,
  );
  return loadedModule.exports;
}

function database(rows, cap = 500) {
  return { from() {
    let filtered = [...rows];
    const orders = [];
    const query = {
      select() { return query; },
      eq(key, value) { filtered = filtered.filter(row => row[key] === value); return query; },
      order(key, { ascending }) { orders.push([key, ascending]); return query; },
      async range(start, end) {
        filtered.sort((a, b) => {
          for (const [key, ascending] of orders) {
            if (a[key] !== b[key]) return (a[key] < b[key] ? -1 : 1) * (ascending ? 1 : -1);
          }
          return 0;
        });
        return { data: filtered.slice(start, Math.min(end + 1, start + cap)), error: null };
      },
    };
    return query;
  } };
}
const { getAwaitingReimbursements, getCurrentHouseholdMember } = load('lib/supabase/queries.ts');
const reimbursement = load('lib/reimbursement.ts');
const link = { default: ({ children, ...props }) => React.createElement('a', props, children) };
const row = (id, date, extra = {}) => ({ id, date, amount: '1000', paid_by: 'joint', reimbursed: false, category_id: 'food', ...extra });

test('all months, stable oldest-first order, and reimbursement eligibility', async () => {
  const result = await getAwaitingReimbursements(database([
    row('b', '2026-09-01'), row('z', '2025-01-01'),
    row('a', '2026-09-01', { reimbursement_requester: 'adel', creator: { name: 'daniel' } }),
    row('paid', '2024-01-01', { reimbursed: true }),
    row('personal', '2024-01-01', { paid_by: 'daniel' }),
    row('adel', '2024-01-01', { paid_by: 'adel' }),
  ]));
  assert.deepEqual(result.map(t => t.id), ['z', 'a', 'b']);
  assert.deepEqual(result.map(t => t.reimbursementRequester), [null, 'adel', null]);
  assert.equal(result[1].createdBy, 'daniel');
  assert.equal(result.reduce((sum, t) => sum + t.amount, 0), 3000);
});

test('looks up the requester default by the signed-in account', async () => {
  let accountId = 'daniel-id';
  const members = { 'daniel-id': { name: 'daniel' }, 'adel-id': { name: 'adel' } };
  const client = {
    auth: { getClaims: async () => ({ data: { claims: { sub: accountId } } }) },
    from(table) {
      assert.equal(table, 'household_users');
      return { select: () => ({ eq(column, id) {
        assert.equal(column, 'id');
        return { maybeSingle: async () => ({ data: members[id] ?? null }) };
      } }) };
    },
  };
  assert.equal(await getCurrentHouseholdMember(client), 'daniel');
  accountId = 'adel-id';
  assert.equal(await getCurrentHouseholdMember(client), 'adel');
  accountId = 'unmapped-id';
  assert.equal(await getCurrentHouseholdMember(client), null);
});

test('reads beyond 1000 rows and respects smaller server caps', async () => {
  const rows = Array.from({ length: 1103 }, (_, i) => row(String(i).padStart(4, '0'), '2026-01-01'));
  const result = await getAwaitingReimbursements(database(rows, 137));
  assert.equal(result.length, 1103);
  assert.equal(new Set(result.map(t => t.id)).size, 1103);
  assert.equal(result.reduce((sum, t) => sum + t.amount, 0), 1103000);
  assert.deepEqual(await getAwaitingReimbursements(database([])), []);
});

test('query failures are surfaced instead of showing an empty queue', async () => {
  const db = database([]);
  const query = db.from();
  query.range = async () => ({ data: null, error: new Error('offline') });
  await assert.rejects(getAwaitingReimbursements({ from: () => query }), /offline/);
});

test('mark, refresh, undo and failed saves preserve correct data', async () => {
  const rows = [row('one', '2025-02-01', { reimbursement_requester: 'adel' })];
  const invalidated = [];
  let fail = false;
  const query = {
    update(fields) { query.fields = fields; return query; },
    eq() { return query; }, select() { return query; },
    async single() {
      if (fail) return { data: null, error: new Error('denied') };
      Object.assign(rows[0], query.fields);
      return { data: { id: 'one' }, error: null };
    },
  };
  const { setReimbursed } = load('app/reimbursements/actions.ts', {
    'next/cache': { revalidatePath: p => invalidated.push(p) },
    '../../lib/supabase/server': { createClient: async () => ({ from: () => query }) },
  });
  assert.equal((await setReimbursed('one', '2026-09-07')).error, null);
  assert.equal(rows[0].reimbursed_date, '2026-09-07');
  assert.equal(rows[0].reimbursement_requester, 'adel');
  assert.deepEqual(await getAwaitingReimbursements(database(rows)), []);
  assert.deepEqual(invalidated, ['/', '/transactions', '/joint-spending', '/reimbursements']);
  assert.equal((await setReimbursed('one', null)).error, null);
  assert.equal(rows[0].reimbursed_date, null);
  assert.deepEqual((await getAwaitingReimbursements(database(rows))).map(t => t.reimbursementRequester), ['adel']);
  fail = true;
  assert.ok((await setReimbursed('one', '2026-09-07')).error);
  assert.equal((await getAwaitingReimbursements(database(rows))).length, 1);
  assert.ok((await setReimbursed('one', 'bad-date')).error);
});

test('queue renders requesters, full dates, amounts, accessible actions and empty state', () => {
  const { default: Queue } = load('app/reimbursements/ReimbursementQueue.tsx', {
    'next/link': link,
    '../../lib/reimbursement': reimbursement,
    '../../lib/settlement': { formatIDR: amount => `Rp ${amount}` },
    './actions': { setReimbursed: async () => ({ error: null }) },
  });
  const transaction = { date: '2025-01-02', amount: 1000, categoryId: 'food' };
  const html = renderToStaticMarkup(React.createElement(Queue, {
    transactions: [
      { ...transaction, id: 'a', note: 'Groceries', createdBy: 'daniel', reimbursementRequester: 'adel' },
      { ...transaction, id: 'b', note: 'Lunch', createdBy: 'daniel', reimbursementRequester: null },
      { ...transaction, id: 'c', note: 'Dinner', createdBy: null, reimbursementRequester: null },
    ],
    categories: [{ id: 'food', name: 'Food', icon: '🍎' }],
  }));
  assert.match(html, /Jan 2, 2025/);
  assert.match(html, /Groceries[\s\S]*?Reimbursement for Adel[\s\S]*?<\/article>/);
  assert.match(html, /Lunch[\s\S]*?Reimbursement for Daniel[\s\S]*?<\/article>/);
  assert.match(html, /Dinner[\s\S]*?Recipient unknown[\s\S]*?<\/article>/);
  assert.match(html, /Mark reimbursed/);
  assert.match(html, /Rp 1000/);
  assert.match(html, /aria-busy="false"/);
  const empty = renderToStaticMarkup(React.createElement(Queue, { transactions: [], categories: [] }));
  assert.match(empty, /All caught up—no reimbursements awaiting payment/);
  assert.doesNotMatch(empty, /Mark reimbursed/);
});

test('transactions show the requester of paid and pending joint rows separately from the logger', () => {
  const { default: TransactionsList } = load('app/transactions/TransactionsList.tsx', {
    'next/link': link,
    '../../components/ReimbursementShortcut': { default: () => null },
    '../../lib/reimbursement': reimbursement,
  });
  const today = new Date(2025, 0, 2);
  const joint = { categoryId: 'food', date: '2025-01-02', amount: 1000, paidBy: 'joint', createdBy: 'daniel' };
  const html = renderToStaticMarkup(React.createElement(TransactionsList, {
    categories: [{ id: 'food', name: 'Food', icon: '🍎' }],
    transactions: [
      { ...joint, id: 'paid', reimbursementRequester: 'adel', reimbursed: true },
      { ...joint, id: 'legacy', reimbursementRequester: null, reimbursed: false },
      { ...joint, id: 'unattributed', createdBy: null, reimbursementRequester: null, reimbursed: false },
    ],
    awaiting: [],
    today,
    monthDate: today,
  }));
  assert.match(html, /✓ Reimbursed<\/span>.*Reimbursement for Adel/);
  assert.match(html, /Logged by.*Daniel/);
  assert.match(html, /Reimbursement for Daniel/);
  assert.match(html, /Recipient unknown/);
});
