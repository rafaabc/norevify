'use strict';

const { expect } = require('chai');
const request = require('supertest');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

// Only the rejection path: the 200 needs INTEGRATION_USER_ID to point at a user that
// exists before the server starts, so it is covered in test/integration.
describe('GET /api/integrations/monthly-total', () => {
  it('rejects a request without a valid integration token', async () => {
    const res = await request(BASE_URL)
      .get('/api/integrations/monthly-total?month=2025-11')
      .set('Authorization', 'Bearer wrong-token');
    expect(res.status).to.equal(401);
  });
});
