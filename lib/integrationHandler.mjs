import integrationService from './services/integration.service.js';
import { connectDB } from './db.mjs';
import { isValidBearer } from './cronAuth.mjs';
import { errorResponse } from './handlerResponse.mjs';

// Lives outside app/api so it loads under plain `node --test` (no 'next/server').
// `report` is forwarded to errorResponse and only overridden by tests.
export async function handleMonthlyTotal(request, report) {
  if (!isValidBearer(request.headers.get('authorization'), process.env.INTEGRATION_TOKEN)) {
    return Response.json({ message: 'Unauthorized' }, { status: 401 });
  }

  try {
    await connectDB();
    const month = new URL(request.url).searchParams.get('month');
    return Response.json(await integrationService.getMonthlyTotal(month));
  } catch (err) {
    return errorResponse(err, { route: '/api/integrations/monthly-total' }, report);
  }
}
