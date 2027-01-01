// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy.mjs';

const run = () => proxy(new NextRequest('https://example.com/'));
const nonceOf = (csp) => /'nonce-([^']+)'/.exec(csp)?.[1];

describe('proxy CSP', () => {
  // Next reads the nonce from the *request* CSP header while rendering. Without it
  // no script gets a nonce and 'strict-dynamic' blocks every one of them.
  it('forwards the response CSP on the request headers', () => {
    const res = run();
    const csp = res.headers.get('content-security-policy');

    expect(res.headers.get('x-middleware-request-content-security-policy')).toBe(csp);
    expect(res.headers.get('x-middleware-request-x-nonce')).toBe(nonceOf(csp));
  });

  it('generates a new nonce on every request', () => {
    const [a, b] = [run(), run()].map((r) => nonceOf(r.headers.get('content-security-policy')));

    expect(a).toBeTruthy();
    expect(a).not.toBe(b);
  });
});
