import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { AuthHeading, AuthLayout } from '@/components/auth/AuthLayout';
import { useTokenInfo } from '@/components/auth/useTokenInfo';
import { PageMeta } from '@/components/common/PageMeta';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { useSetUser } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { applyServerErrors, newPasswordSchema } from '@/lib/forms';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const info = useTokenInfo(token, 'reset');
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
      const { user } = await api.post('/auth/reset-password', { token, password });
      setUser(user);
      toast('Your password has been reset.');
      navigate('/account', { replace: true });
    } catch (err) {
      if (err.code === 'TOKEN_INVALID') setExpired(true);
      else if (!applyServerErrors(err, setError, ['password'])) setMessage(err.message);
    }
  });

  const isExpired = expired || info.isError || !/^[a-f0-9]{64}$/.test(token);

  return (
    <AuthLayout candle="pillar">
      <PageMeta title="Reset password" noindex />
      {isExpired ? (
        <>
          <h1 className="font-display m-0 text-[34px] leading-[1.08] font-light md:text-[44px] md:leading-[1.05]">
            This link has expired.
          </h1>
          <p className="m-0 text-[15px] leading-[1.6] text-muted">
            Reset links last for 1 hour. Ask for a new one and use it soon.
          </p>
          <ButtonLink to="/forgot-password" className="self-start">
            Request a new link
          </ButtonLink>
        </>
      ) : (
        <>
          <AuthHeading
            title="Set a new password"
            subtitle={
              info.data?.email
                ? `For ${info.data.email}. You’ll be logged in afterwards.`
                : 'You’ll be logged in afterwards.'
            }
          />
          {message && <Alert>{message}</Alert>}
          <form onSubmit={onSubmit} noValidate className="m-0 flex flex-col gap-[18px]">
            <Field
              label="New password"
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
              {isSubmitting ? 'Saving…' : 'Reset password'}
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
