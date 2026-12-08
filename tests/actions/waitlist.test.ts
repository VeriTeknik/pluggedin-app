import { beforeEach, describe, expect, it, vi } from 'vitest';

const onConflictDoNothing = vi.fn().mockResolvedValue(undefined);
const values = vi.fn(() => ({ onConflictDoNothing }));
const insert = vi.fn(() => ({ values }));
const check = vi.fn();

vi.mock('@/db', () => ({ db: { insert: (...a: unknown[]) => insert(...(a as [])) } }));
vi.mock('@/lib/rate-limiter', () => ({ rateLimiter: { check: (...a: unknown[]) => check(...a) } }));
vi.mock('next/headers', () => ({
  headers: async () => new Map([['x-forwarded-for', '1.2.3.4, 10.0.0.1']]),
}));

import { joinWaitlist } from '@/app/actions/waitlist';

describe('joinWaitlist', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    check.mockResolvedValue({ success: true });
  });

  it('stores trimmed name and lowercased email', async () => {
    const res = await joinWaitlist({ name: '  Ada ', email: ' Ada@Example.COM ', locale: 'tr' });
    expect(res).toEqual({ success: true });
    expect(values).toHaveBeenCalledWith({ name: 'Ada', email: 'ada@example.com', locale: 'tr' });
    const { waitlistTable } = await import('@/db/schema');
    expect(onConflictDoNothing).toHaveBeenCalledWith({ target: waitlistTable.email });
    expect(check).toHaveBeenCalledWith('waitlist:ip:10.0.0.1', 5, 3600);
  });

  it('rejects invalid email without touching rate limit or db', async () => {
    const res = await joinWaitlist({ name: 'Ada', email: 'nope' });
    expect(res).toEqual({ success: false, error: 'invalid' });
    expect(check).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('silently accepts honeypot submissions', async () => {
    const res = await joinWaitlist({ name: 'bot', email: 'b@b.co', website: 'spam' });
    expect(res).toEqual({ success: true });
    expect(insert).not.toHaveBeenCalled();
  });

  it('returns rate_limited when over the limit', async () => {
    check.mockResolvedValue({ success: false });
    const res = await joinWaitlist({ name: 'Ada', email: 'a@b.co' });
    expect(res).toEqual({ success: false, error: 'rate_limited' });
    expect(insert).not.toHaveBeenCalled();
  });

  it('stores null locale for an unknown locale instead of rejecting', async () => {
    const res = await joinWaitlist({ name: 'Ada', email: 'a@b.co', locale: 'en-US' });
    expect(res).toEqual({ success: true });
    expect(values).toHaveBeenCalledWith({ name: 'Ada', email: 'a@b.co', locale: null });
  });
});
