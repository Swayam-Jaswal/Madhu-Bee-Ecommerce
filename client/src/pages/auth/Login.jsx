import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { AuthHeading, AuthLayout } from '@/components/auth/AuthLayout';
import { GoogleButton, OrDivider } from '@/components/auth/GoogleButton';
import { PageMeta } from '@/components/common/PageMeta';
import { Alert, TextButton } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { LockIcon } from '@/components/brand/icons';
import { safeNext, useAuth, useSetUser } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { emailField } from '@/lib/forms';

const schema = z.object({ email: emailField, password: z.string().min(1, 'Enter your password') });

const MESSAGES = {
  INVALID_CREDENTIALS: { tone: 'error', text: 'Wrong email or password.' },
  SIGNUP_INCOMPLETE: {
    tone: 'notice',
    text: 'Finish creating your account — we’ve emailed you a link.',
    resend: true,
  },
  USE_GOOGLE: { tone: 'notice', text: 'This account uses Google sign-in.' },
  ACCOUNT_BLOCKED: { tone: 'error', text: 'Your account has been blocked. Please contact us.' },
  RATE_LIMITED: { tone: 'error', text: 'Too many attempts. Please try again in a few minutes.' },
};

export default function Login() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const fromCheckout = next.startsWith('/checkout');
  const navigate = useNavigate();
  const setUser = useSetUser();
  const [message, setMessage] = useState(null);
  const [resending, setResending] = useState(false);

  const { register, handleSubmit, getValues, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = formState;

  const { user: current } = useAuth();

  const done = (user) => {
    setUser(user);
    navigate(next, { replace: true });
  };

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    try {
      const { user } = await api.post('/auth/login', values);
      done(user);
    } catch (err) {
      setMessage(MESSAGES[err.code] ?? { tone: 'error', text: err.message });
    }
  });

  const onGoogleError = (err) =>
    setMessage(MESSAGES[err.code] ?? { tone: 'error', text: err.message });

  const resend = async () => {
    setResending(true);
    try {
      await api.post('/auth/resend-verification', { email: getValues('email') });
      toast('We’ve sent you a new link.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setResending(false);
    }
  };

  if (current && !isSubmitting) return <Navigate to={next} replace />;

  return (
    <AuthLayout candle="taper">
      <PageMeta title="Log in" description="Log in to see your orders and check out faster." />
      {fromCheckout && (
        <span className="inline-flex items-center gap-2 self-start rounded-full bg-status-confirmed-bg px-3 py-[7px] text-xs font-semibold md:px-3.5 md:py-2 md:text-[13px]">
          <LockIcon />
          Log in to continue to checkout
        </span>
      )}
      <AuthHeading
        title="Welcome back"
        subtitle={
          <span className="hidden md:inline">Log in to see your orders and check out faster.</span>
        }
      />
      {message && (
        <Alert tone={message.tone}>
          {message.text}
          {message.resend && (
            <TextButton onClick={resend} disabled={resending}>
              Resend link
            </TextButton>
          )}
        </Alert>
      )}
      <GoogleButton onSuccess={done} onError={onGoogleError} />
      <OrDivider />
      <form onSubmit={onSubmit} noValidate className="m-0 flex flex-col gap-[18px]">
        <Field label="Email" required error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...register('email')} />
        </Field>
        <Field
          label="Password"
          required
          error={errors.password?.message}
          labelExtra={
            <Link to="/forgot-password" className="link text-[13px]">
              Forgot password?
            </Link>
          }
        >
          <PasswordInput autoComplete="current-password" {...register('password')} />
        </Field>
        <Button type="submit" block className="mt-1" disabled={isSubmitting}>
          {isSubmitting ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
      <p className="m-0 text-center text-sm text-propolis-line">
        New here?{' '}
        <Link
          to={next === '/account' ? '/signup' : `/signup?next=${encodeURIComponent(next)}`}
          className="link"
        >
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
