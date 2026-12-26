import { handleMonthlyTotal } from '@/lib/integrationHandler.mjs';

export const GET = (request) => handleMonthlyTotal(request);
