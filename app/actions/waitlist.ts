'use server';

import { headers } from 'next/headers';
import { z } from 'zod';

import { db } from '@/db';
import { waitlistTable } from '@/db/schema';
import { locales } from '@/i18n/config';
import { rateLimiter } from '@/lib/rate-limiter';

const waitlistSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  locale: z.enum(locales).optional().catch(undefined), // unknown locale must not block sign-up
});

export type WaitlistFormData = {
  name: string;
  email: string;
  locale?: string;
  website?: string; // honeypot
};

export type WaitlistResult =
  | { success: true }
  | { success: false; error: 'invalid' | 'rate_limited' | 'server' };

export async function joinWaitlist(data: WaitlistFormData): Promise<WaitlistResult> {
  try {
    // Honeypot: bots fill hidden fields. Pretend success.
    if (data.website) return { success: true };

    const parsed = waitlistSchema.safeParse({
      name: data.name,
      email: data.email,
      locale: data.locale,
    });
    if (!parsed.success) return { success: false, error: 'invalid' };

    // 5 sign-ups per hour per IP
    const headersList = await headers();
    const forwarded = headersList.get('x-forwarded-for');
    const ip = forwarded?.split(',')[0]?.trim() || headersList.get('x-real-ip')?.trim() || null;
    const userAgent = headersList.get('user-agent') || 'unknown-ua';
    const rateKey = ip ? `waitlist:ip:${ip}` : `waitlist:ua:${userAgent}`;
    const rateCheck = await rateLimiter.check(rateKey, 5, 3600);
    if (!rateCheck.success) return { success: false, error: 'rate_limited' };

    // Already-listed emails succeed silently (no enumeration).
    await db
      .insert(waitlistTable)
      .values({
        name: parsed.data.name,
        email: parsed.data.email,
        locale: parsed.data.locale ?? null,
      })
      .onConflictDoNothing({ target: waitlistTable.email });

    return { success: true };
  } catch (error) {
    console.error('Error joining waitlist:', error);
    return { success: false, error: 'server' };
  }
}
