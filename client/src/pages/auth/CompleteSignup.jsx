import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { AuthHeading, AuthLayout } from '@/components/auth/AuthLayout';
import { useTokenInfo } from '@/components/auth/useTokenInfo';
import { PageMeta } from '@/components/common/PageMeta';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { useSetUser } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { applyServerErrors, emailField, newPasswordSchema } from '@/lib/forms';

function ExpiredLink() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(z.object({ email: emailField })),
    defaultValues: { email: '' },
  });
  const onSubmit = handleSubmit(async ({ email }) => {
    try {
      await api.post('/auth/resend-verification', { email });
      setSent(true);
    } catch (err) {
      toast.error(err.message);
    }
  });
  return (
    <>
      <AuthHeading
        size="md"
        title="This link has expired or was already used."
        subtitle="Enter your email and we’ll send a new one."
      />
      {sent && (
        <Alert tone="notice">If that account still needs confirming, we’ve sent a new link.</Alert>
      )}
      <form onSubmit={onSubmit} noValidate className="m-0 flex flex-col gap-[18px]">
        <Field label="Email" required error={formState.errors.email?.message}>
          <Input type="email" autoComplete="email" {...register('email')} />
        </Field>
        <Button type="submit" block disabled={formState.isSubmitting}>
          Send a new link
        </Button>
      </form>
    </>
  );
}

export default function CompleteSignup() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const info = useTokenInfo(token, 'signup');
  const navigate = useNavigate();
  const setUser = useSetUser();
  const [expired, setExpired] = useState(false);
  const [message, setMessage] = useState(null);

  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '', confirm: '' },
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = handleSubmit(async ({ password }) => {
    setMessage(null);
    try {
      const { user } = await api.post('/auth/complete-signup', { token, password });
      setUser(user);
      toast('Welcome to Madhu-Bee');
      navigate('/account', { replace: true });
    } catch (err) {
      if (err.code === 'TOKEN_INVALID') setExpired(true);
      else if (!applyServerErrors(err, setError, ['password'])) setMessage(err.message);
    }
  });

  const isExpired = expired || info.isError || !/^[a-f0-9]{64}$/.test(token);

  return (
    <AuthLayout candle="pillar">
      <PageMeta title="Choose a password" noindex />
      {isExpired ? (
        <ExpiredLink />
      ) : (
        <>
          <AuthHeading
            eyebrow="Last step"
            title="Choose a password"
            subtitle={info.data?.email ? `For ${info.data.email}` : '\u00a0'}
          />
          {message && <Alert>{message}</Alert>}
          <form onSubmit={onSubmit} noValidate className="m-0 flex flex-col gap-[18px]">
            <Field
              label="Password"
              required
              hint="8 to 64 characters"
              error={errors.password?.message}
            >
              <PasswordInput autoComplete="new-password" maxLength={64} {...register('password')} />
            </Field>
            <Field label="Confirm password" required error={errors.confirm?.message}>
              <PasswordInput autoComplete="new-password" maxLength={64} {...register('confirm')} />
            </Field>
            <Button type="submit" block disabled={isSubmitting || info.isPending}>
              {isSubmitting ? 'Creating your account…' : 'Create account'}
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
