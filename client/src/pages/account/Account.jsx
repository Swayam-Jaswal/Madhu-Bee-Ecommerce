import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { AccountLayout } from '@/components/account/AccountLayout';
import { Avatar } from '@/components/account/Avatar';
import { PageMeta } from '@/components/common/PageMeta';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { Input } from '@/components/ui/input';
import { useAuth, useSetUser } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { formatPhone } from '@/lib/format';
import { applyServerErrors, nameField, passwordField } from '@/lib/forms';
import { firstName } from '@/lib/utils';

const sectionClass = 'card p-5 md:p-7';
const h2Class = 'font-display m-0 text-[22px] font-normal md:text-[26px]';
const grid =
  'grid grid-cols-1 gap-[18px] md:grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] md:gap-x-5';
const inputClass = 'h-12 md:h-[52px]';

const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, '').replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, ''))
  .refine((v) => v === '' || /^[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit mobile number');

function ProfileSection({ user }) {
  const setUser = useSetUser();
  const { register, handleSubmit, reset, setError, formState } = useForm({
    resolver: zodResolver(z.object({ name: nameField, phone: phoneSchema })),
    defaultValues: { name: user.name, phone: user.phone ? formatPhone(user.phone) : '' },
  });
  useEffect(() => {
    reset({ name: user.name, phone: user.phone ? formatPhone(user.phone) : '' });
  }, [user.name, user.phone, reset]);
  const { errors, isSubmitting } = formState;

  const onSubmit = handleSubmit(async (values) => {
    try {
      const { user: updated } = await api.patch('/me', {
        name: values.name,
        phone: values.phone || null,
      });
      setUser(updated);
      toast('Saved');
    } catch (err) {
      if (!applyServerErrors(err, setError, ['name', 'phone'])) toast.error(err.message);
    }
  });

  return (
    <section className={sectionClass} aria-labelledby="h-profile">
      <div className="flex items-center justify-between gap-4">
        <h2 id="h-profile" className={h2Class}>
          Profile
        </h2>
        {user.avatarUrl && (
          <span className="flex items-center gap-2.5 text-[13px] text-muted">
            <Avatar user={user} size={40} />
            <span className="hidden md:inline">Photo from Google</span>
          </span>
        )}
      </div>
      <form onSubmit={onSubmit} noValidate className="m-0 flex flex-col gap-[18px]">
        <div className={grid}>
          <Field label="Name" error={errors.name?.message}>
            <Input
              autoComplete="name"
              maxLength={60}
              className={inputClass}
              {...register('name')}
            />
          </Field>
          <Field label="Mobile number" optional error={errors.phone?.message}>
            <Input
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={16}
              className={inputClass}
              {...register('phone')}
            />
          </Field>
          <Field label="Email" hint="Your email can’t be changed." className="md:col-span-full">
            <Input
              value={user.email}
              disabled
              readOnly
              className={`${inputClass} border-line bg-wax text-muted`}
            />
          </Field>
        </div>
        <Button type="submit" className="w-full md:w-auto md:self-start" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save'}
        </Button>
      </form>
    </section>
  );
}

function PasswordSection({ user }) {
  const setUser = useSetUser();
  const hasPw = user.hasPassword;
  const schema = z
    .object({
      currentPassword: hasPw
        ? z.string().min(1, 'Enter your current password')
        : z.string().optional(),
      newPassword: passwordField,
      confirm: z.string().min(1, 'Confirm your new password'),
    })
    .refine((v) => v.newPassword === v.confirm, {
      path: ['confirm'],
      message: 'Passwords don’t match',
    });
  const { register, handleSubmit, reset, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = handleSubmit(async (values) => {
    try {
      const body = {
        newPassword: values.newPassword,
        ...(hasPw ? { currentPassword: values.currentPassword } : {}),
      };
      const { user: updated } = await api.patch('/me/password', body);
      setUser(updated);
      reset();
      toast(hasPw ? 'Password changed' : 'Password set');
    } catch (err) {
      if (!applyServerErrors(err, setError, ['currentPassword', 'newPassword']))
        toast.error(err.message);
    }
  });

  return (
    <section className={sectionClass} aria-labelledby="h-pw">
      <h2 id="h-pw" className={h2Class}>
        {hasPw ? 'Password' : 'Set a password'}
      </h2>
      <form onSubmit={onSubmit} noValidate className="m-0 flex flex-col gap-[18px]">
        {hasPw && (
          <Field
            label="Current password"
            error={errors.currentPassword?.message}
            className="md:max-w-[360px]"
          >
            <PasswordInput
              toggleLabel="current password"
              autoComplete="current-password"
              className={inputClass}
              {...register('currentPassword')}
            />
          </Field>
        )}
        <div className={grid}>
          <Field label="New password" hint="8 to 64 characters" error={errors.newPassword?.message}>
            <PasswordInput
              toggleLabel="new password"
              autoComplete="new-password"
              maxLength={64}
              className={inputClass}
              {...register('newPassword')}
            />
          </Field>
          <Field label="Confirm new password" error={errors.confirm?.message}>
            <PasswordInput
              toggleLabel="password confirmation"
              autoComplete="new-password"
              maxLength={64}
              className={inputClass}
              {...register('confirm')}
            />
          </Field>
        </div>
        <div className="flex flex-col items-stretch gap-[18px] md:flex-row md:flex-wrap md:items-center">
          <Button type="submit" className="w-full md:w-auto" disabled={isSubmitting}>
            {hasPw ? 'Change password' : 'Set password'}
          </Button>
          {hasPw && (
            <span className="text-center text-xs text-muted md:text-left md:text-[13px]">
              You’ll be signed out on your other devices.
            </span>
          )}
        </div>
      </form>
    </section>
  );
}

function DeleteSection({ user }) {
  const setUser = useSetUser();
  const navigate = useNavigate();
  const schema = z.object({
    confirm: z.string().refine((v) => v === 'DELETE', 'Type DELETE to confirm'),
    password: user.hasPassword ? z.string().min(1, 'Enter your password') : z.string().optional(),
  });
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { confirm: '', password: '' },
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = handleSubmit(async (values) => {
    try {
      await api.post('/me/delete', {
        confirm: values.confirm,
        ...(user.hasPassword ? { password: values.password } : {}),
      });
      setUser(null);
      toast('Your account has been deleted.');
      navigate('/', { replace: true });
    } catch (err) {
      if (!applyServerErrors(err, setError, ['confirm', 'password'])) toast.error(err.message);
    }
  });

  return (
    <section className={`${sectionClass} shadow-[inset_0_0_0_1px_#E8C9BE]`} aria-labelledby="h-del">
      <h2 id="h-del" className={h2Class}>
        Delete account
      </h2>
      <p className="m-0 max-w-[560px] text-sm leading-[1.6] text-propolis-line md:text-[15px] md:leading-[1.65]">
        Deleting your account removes your profile and saved addresses. Your past orders are kept
        for tax records.
      </p>
      <form onSubmit={onSubmit} noValidate className="m-0 flex flex-col gap-[18px]">
        <div className={grid}>
          <Field label="Type DELETE to confirm" error={errors.confirm?.message}>
            <Input
              placeholder="DELETE"
              autoComplete="off"
              autoCapitalize="characters"
              className={inputClass}
              {...register('confirm')}
            />
          </Field>
          {user.hasPassword && (
            <Field label="Password" error={errors.password?.message}>
              <PasswordInput
                toggleLabel="account deletion password"
                autoComplete="current-password"
                className={inputClass}
                {...register('password')}
              />
            </Field>
          )}
        </div>
        <Button
          type="submit"
          variant="outline"
          disabled={isSubmitting}
          className="w-full text-error shadow-[inset_0_0_0_1.5px_var(--color-error)] hover:bg-[#F7E1DA] hover:text-error md:w-auto md:self-start"
        >
          {isSubmitting ? 'Deleting…' : 'Delete my account'}
        </Button>
      </form>
    </section>
  );
}

export default function Account() {
  const { user } = useAuth();
  return (
    <AccountLayout
      title="Your account"
      greeting={`Namaste, ${firstName(user.name)}`}
      contentClassName="md:max-w-[760px]"
    >
      <PageMeta title="Your account" noindex />
      <ProfileSection user={user} />
      <PasswordSection key={String(user.hasPassword)} user={user} />
      <DeleteSection key={`d-${user.hasPassword}`} user={user} />
    </AccountLayout>
  );
}
