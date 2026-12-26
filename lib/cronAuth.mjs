import crypto from 'node:crypto';

/**
 * Constant-time check that an incoming `Authorization` header is `Bearer <secret>`.
 * Returns false (never authenticates) when the secret is unset — a bare
 * `authHeader !== \`Bearer ${undefined}\`` comparison would otherwise let a literal
 * "Bearer undefined" header through on a misconfigured deploy.
 */
export function isValidBearer(authHeader, secret) {
  if (!secret || !authHeader) return false;

  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authHeader);
  if (expected.length !== actual.length) return false;

  return crypto.timingSafeEqual(expected, actual);
}

export function isValidCronRequest(authHeader) {
  return isValidBearer(authHeader, process.env.CRON_SECRET);
}
