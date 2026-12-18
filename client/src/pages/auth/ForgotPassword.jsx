import { useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AuthHeading, AuthLayout, MailHex } from '@/components/auth/AuthLayout';
import { PageMeta } from '@/components/common/PageMeta';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { emailField } from '@/lib/forms';

function BackToLogin() {
  return (
    <Link
      to="/login"
      className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-medium no-underline"
    >
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      Back to log in
    </Link>
  );
}

export default function ForgotPassword() {
  const [sentTo, setSentTo] = useState(null);
  const [message, setMessage] = useState(null);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(z.object({ email: emailField })),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    setMessage(null);
    try {
      await api.post('/auth/forgot-password', { email });
      setSentTo(email.trim().toLowerCase());
    } catch (err) {
      setMessage(
        err.code === 'EMAIL_SEND_FAILED'
          ? 'We couldn’t send the email. Please try again.'
          : err.message,
      );
    }
  });

  return (
    <AuthLayout candle="tealight">
      <PageMeta title="Forgot password" />
      <BackToLogin />
      {sentTo ? (
        <>
          <MailHex />
          <h1 className="font-display m-0 text-[34px] leading-[1.08] font-light md:text-[44px] md:leading-[1.05]">
            Check your inbox
          </h1>
          <p className="m-0 text-base leading-[1.6] text-propolis-line">
            If an account exists for <strong className="break-all">{sentTo}</strong>, we’ve sent a
            reset link. It expires in 1 hour.
          </p>
        </>
      ) : (
        <>
          <AuthHeading
            title="Forgot your password?"
            subtitle="Enter your email and we’ll send you a link to reset it."
          />
          {message && <Alert>{message}</Alert>}
          <form onSubmit={onSubmit} noValidate className="m-0 flex flex-col gap-[18px]">
            <Field label="Email" required error={formState.errors.email?.message}>
              <Input type="email" autoComplete="email" {...register('email')} />
            </Field>
            <Button type="submit" block disabled={formState.isSubmitting}>
              {formState.isSubmitting ? 'Sending…' : 'Send reset link'}
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
