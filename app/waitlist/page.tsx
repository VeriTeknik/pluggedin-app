'use client';

import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { joinWaitlist } from '@/app/actions/waitlist';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function WaitlistPage() {
  const { t, i18n } = useTranslation('landing');
  const formRef = useRef<HTMLFormElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorKey(null);
    try {
      const formData = new FormData(formRef.current!);
      const result = await joinWaitlist({
        name: (formData.get('name') as string) || '',
        email: (formData.get('email') as string) || '',
        website: (formData.get('website') as string) || '',
        locale: i18n.resolvedLanguage,
      });
      if (result.success) {
        setDone(true);
      } else {
        setErrorKey(`waitlist.errors.${result.error}`);
      }
    } catch {
      setErrorKey('waitlist.errors.server');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main lang={i18n.resolvedLanguage} className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-700 dark:text-amber-500">
            {t('waitlist.eyebrow')}
          </p>
          <CardTitle className="text-2xl">{t('waitlist.title')}</CardTitle>
          <CardDescription>{t('waitlist.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          {done ? (
            <div role="status" className="flex flex-col items-center gap-3 py-6 text-center">
              <CheckCircle2 className="h-10 w-10 text-green-600" aria-hidden="true" />
              <p className="font-medium">{t('waitlist.success.title')}</p>
              <p className="text-sm text-muted-foreground">{t('waitlist.success.body')}</p>
            </div>
          ) : (
            <form ref={formRef} method="post" onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">{t('waitlist.form.name')}</Label>
                <Input id="name" name="name" required maxLength={100} autoComplete="name" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{t('waitlist.form.email')}</Label>
                <Input id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
              </div>
              {/* Honeypot — hidden from humans */}
              <div className="hidden" aria-hidden="true">
                <input type="text" name="website" tabIndex={-1} autoComplete="off" />
              </div>
              {errorKey && (
                <p role="alert" className="text-sm text-destructive">
                  {t(errorKey)}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? t('waitlist.form.submitting') : t('waitlist.form.submit')}
              </Button>
              <p className="text-xs text-muted-foreground">
                {t('waitlist.form.privacy')}{' '}
                <Link href="/legal/privacy-policy" className="underline">
                  {t('waitlist.form.privacyLink')}
                </Link>
              </p>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
