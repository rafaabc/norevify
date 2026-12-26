'use strict';

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const { startMongo, stopMongo, resetMongo } = require('../helpers/mongo');
const { createUser } = require('../helpers/createUser');
const { createExpense } = require('../../lib/services/expenses.service');
const contract = require('../fixtures/monthly-total.contract.json');

const TOKEN = 'test-integration-token';
const MONTH = `${new Date().getUTCFullYear() - 1}-11`;

let handleMonthlyTotal;
let user;

before(async () => {
  ({ handleMonthlyTotal } = await import('../../lib/integrationHandler.mjs'));
  await startMongo();
});
after(async () => await stopMongo());

beforeEach(async () => {
  await resetMongo();
  user = await createUser({ username: 'owner', email: 'owner@example.com', currency: 'DKK' });
  const other = await createUser({ username: 'other', email: 'other@example.com' });
  await createExpense(user.id, { category: 'Parking', amount: 20.1, date: `${MONTH}-01` });
  await createExpense(user.id, { category: 'Toll', amount: 10.2, date: `${MONTH}-30` });
  await createExpense(other.id, { category: 'Parking', amount: 999, date: `${MONTH}-15` });
  process.env.INTEGRATION_TOKEN = TOKEN;
  process.env.INTEGRATION_USER_ID = user.id;
});

// report is injected: the real one calls Sentry, which needs Next's instrumentation.
const call = (query, authorization = `Bearer ${TOKEN}`) =>
  handleMonthlyTotal(
    new Request(`http://localhost/api/integrations/monthly-total${query}`, {
      headers: authorization ? { authorization } : {},
    }),
    (err) => err.status || 500,
  );

describe('GET /api/integrations/monthly-total', () => {
  it("returns only the configured user's total for the month", async () => {
    const res = await call(`?month=${MONTH}`);

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(await res.json(), { month: MONTH, total: 30.3, currency: 'DKK' });
  });

  it('ignores a userId in the URL', async () => {
    const other = await createUser({ username: 'victim', email: 'victim@example.com' });
    await createExpense(other.id, { category: 'Tax', amount: 500, date: `${MONTH}-10` });

    const res = await call(`?month=${MONTH}&userId=${other.id}`);

    assert.strictEqual((await res.json()).total, 30.3);
  });

  it('matches the contract fields and types', async () => {
    const body = await (await call(`?month=${MONTH}`)).json();
    const shape = (o) => Object.entries(o).map(([k, v]) => [k, typeof v]);

    assert.deepStrictEqual(shape(body), shape(contract));
  });

  it('returns total 0 for a month without expenses', async () => {
    const res = await call(`?month=${MONTH.slice(0, 4)}-01`);

    assert.strictEqual(res.status, 200);
    assert.strictEqual((await res.json()).total, 0);
  });

  for (const query of ['', '?month=', '?month=2025-13', '?month=11-2025', '?month=2999-01']) {
    it(`returns 400 for "${query}"`, async () => {
      assert.strictEqual((await call(query)).status, 400);
    });
  }

  for (const header of [null, 'Bearer wrong', 'Bearer ']) {
    it(`returns 401 for Authorization "${header}"`, async () => {
      assert.strictEqual((await call(`?month=${MONTH}`, header)).status, 401);
    });
  }

  it('returns 401 when INTEGRATION_TOKEN is not configured', async () => {
    delete process.env.INTEGRATION_TOKEN;

    assert.strictEqual((await call(`?month=${MONTH}`, 'Bearer undefined')).status, 401);
  });

  for (const [label, id] of [
    ['unset', undefined],
    ['unknown', '000000000000000000000000'],
  ]) {
    it(`returns a masked 500 when INTEGRATION_USER_ID is ${label}`, async () => {
      if (id) process.env.INTEGRATION_USER_ID = id;
      else delete process.env.INTEGRATION_USER_ID;

      const res = await call(`?month=${MONTH}`);

      assert.strictEqual(res.status, 500);
      assert.deepStrictEqual(await res.json(), { message: 'Internal server error' });
    });
  }
});
