import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { AuthHeading, AuthLayout, MailHex } from '@/components/auth/AuthLayout';
import { GoogleButton, OrDivider } from '@/components/auth/GoogleButton';
import { PageMeta } from '@/components/common/PageMeta';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { safeNext, useAuth, useSetUser } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { applyServerErrors, emailField, nameField } from '@/lib/forms';

const schema = z.object({ name: nameField, email: emailField });

const MESSAGES = {
  EMAIL_TAKEN: {
    tone: 'notice',
    text: 'An account with this email already exists — log in instead.',
    login: true,
  },
  USE_GOOGLE: { tone: 'notice', text: 'This email uses Google sign-in.' },
  EMAIL_SEND_FAILED: { tone: 'error', text: 'We couldn’t send the email. Please try again.' },
  ACCOUNT_BLOCKED: { tone: 'error', text: 'Your account has been blocked. Please contact us.' },
  RATE_LIMITED: { tone: 'error', text: 'Too many attempts. Please try again in a few minutes.' },
};

export default function Signup() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const navigate = useNavigate();
  const setUser = useSetUser();
  const [message, setMessage] = useState(null);
  const [sentTo, setSentTo] = useState(null);
  const [resending, setResending] = useState(false);

  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '' },
  });
  const { errors, isSubmitting } = formState;

  const { user: current } = useAuth();

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    try {
      await api.post('/auth/signup', values);
      setSentTo(values.email.trim().toLowerCase());
    } catch (err) {
      if (!applyServerErrors(err, setError, ['name', 'email'])) {
        setMessage(MESSAGES[err.code] ?? { tone: 'error', text: err.message });
      }
    }
  });

  const resend = async () => {
    setResending(true);
    try {
      await api.post('/auth/resend-verification', { email: sentTo });
      toast('We’ve sent you a new link.');
    } catch (err) {
      toast.error(MESSAGES[err.code]?.text ?? err.message);
    } finally {
      setResending(false);
    }
  };

  if (current) return <Navigate to={next} replace />;

  if (sentTo) {
    return (
      <AuthLayout candle="jar">
        <PageMeta title="Check your email" />
        <MailHex />
        <h1 className="font-display m-0 text-[34px] leading-[1.08] font-light md:text-[44px] md:leading-[1.05]">
          Check your email
        </h1>
        <p className="m-0 text-base leading-[1.6] text-propolis-line">
          We sent a link to <strong className="break-all">{sentTo}</strong>. It expires in 24 hours.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={resend} disabled={resending}>
            {resending ? 'Sending…' : 'Resend link'}
          </Button>
          <Button variant="outline" onClick={() => setSentTo(null)}>
            Use a different email
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout candle="jar">
      <PageMeta
        title="Create an account"
        description="Track orders, save addresses and check out in a few taps."
      />
      <AuthHeading
        title="Create an account"
        subtitle="Track orders, save addresses and check out in a few taps."
      />
      {message && (
        <Alert tone={message.tone}>
          {message.text}
          {message.login && (
            <Link
              to={`/login${next !== '/account' ? `?next=${encodeURIComponent(next)}` : ''}`}
              className="link self-start text-sm"
            >
              Log in
            </Link>
          )}
        </Alert>
      )}
      <GoogleButton
        onSuccess={(user) => {
          setUser(user);
          navigate(next, { replace: true });
        }}
        onError={(err) => setMessage(MESSAGES[err.code] ?? { tone: 'error', text: err.message })}
      />
      <OrDivider />
      <form onSubmit={onSubmit} noValidate className="m-0 flex flex-col gap-[18px]">
        <Field label="Name" required hint="2 to 60 characters" error={errors.name?.message}>
          <Input autoComplete="name" maxLength={60} {...register('name')} />
        </Field>
        <Field label="Email" required error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...register('email')} />
        </Field>
        <Button type="submit" block disabled={isSubmitting}>
          {isSubmitting ? 'Sending…' : 'Continue'}
        </Button>
        <span className="text-center text-[13px] text-muted">
          We’ll email you a link to set your password.
        </span>
      </form>
      <p className="m-0 text-center text-sm text-propolis-line">
        Already have an account?{' '}
        <Link to="/login" className="link">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
