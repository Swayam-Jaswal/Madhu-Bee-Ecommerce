import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { STATE_OPTIONS } from '@/lib/states';
import { formatPhone } from '@/lib/format';
import { applyServerErrors } from '@/lib/forms';

const max = (label, n) => `${label} must be at most ${n} characters`;
export const addressSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(60, max('Full name', 60)),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, '').replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, ''))
    .refine((v) => /^[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit mobile number'),
  line1: z.string().trim().min(1, 'Enter address line 1').max(120, max('Address line 1', 120)),
  line2: z.string().trim().max(120, max('Address line 2', 120)),
  landmark: z.string().trim().max(80, max('Landmark', 80)),
  city: z.string().trim().min(1, 'Enter city').max(60, max('City', 60)),
  state: z.string().min(1, 'Choose a state'),
  pincode: z
    .string()
    .trim()
    .regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode'),
  isDefault: z.boolean(),
});

const EMPTY = {
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
  isDefault: false,
};

/**
 * The Address form (pages doc, Checkout and Addresses). `onSave(values)` must return a promise;
 * server field errors are shown on the fields.
 */
export function AddressForm({
  initial,
  title = 'Add address',
  submitLabel = 'Save address',
  onSave,
  onCancel,
  defaultName = '',
}) {
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(addressSchema),
    mode: 'onTouched',
    defaultValues: initial
      ? { ...EMPTY, ...initial, phone: formatPhone(initial.phone) }
      : { ...EMPTY, fullName: defaultName },
  });
  const { errors, isSubmitting } = formState;
  const h = 'h-12 md:h-[52px]';

  const onSubmit = handleSubmit(async (values) => {
    try {
      await onSave(values);
    } catch (err) {
      if (!applyServerErrors(err, setError, Object.keys(EMPTY))) toast.error(err.message);
    }
  });

  return (
    <section
      aria-labelledby="h-address-form"
      className="flex flex-col gap-4 rounded-card bg-wax p-5 md:gap-[22px] md:p-8"
    >
      <h2 id="h-address-form" className="font-display m-0 text-[22px] font-normal md:text-[26px]">
        {title}
      </h2>
      <form onSubmit={onSubmit} noValidate className="m-0 flex flex-col gap-4 md:gap-[22px]">
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] md:gap-x-5 md:gap-y-[18px]">
          <Field
            label="Full name"
            required
            error={errors.fullName?.message}
            className="col-span-2 md:col-span-1"
          >
            <Input autoComplete="name" maxLength={60} className={h} {...register('fullName')} />
          </Field>
          <Field
            label="Mobile number"
            required
            error={errors.phone?.message}
            className="col-span-2 md:col-span-1"
          >
            <Input
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={16}
              className={h}
              {...register('phone')}
            />
          </Field>
          <Field
            label="Address line 1"
            required
            error={errors.line1?.message}
            className="col-span-2 md:col-span-full"
          >
            <Input
              placeholder="Flat, house no., building"
              autoComplete="address-line1"
              maxLength={120}
              className={h}
              {...register('line1')}
            />
          </Field>
          <Field
            label="Address line 2"
            error={errors.line2?.message}
            className="col-span-2 md:col-span-1"
          >
            <Input
              placeholder="Area, street"
              autoComplete="address-line2"
              maxLength={120}
              className={h}
              {...register('line2')}
            />
          </Field>
          <Field
            label="Landmark"
            error={errors.landmark?.message}
            className="col-span-2 md:col-span-1"
          >
            <Input placeholder="Near…" maxLength={80} className={h} {...register('landmark')} />
          </Field>
          <Field label="City" required error={errors.city?.message}>
            <Input
              autoComplete="address-level2"
              maxLength={60}
              className={h}
              {...register('city')}
            />
          </Field>
          <Field
            label="State"
            required
            error={errors.state?.message}
            className="col-span-2 max-md:order-1 md:col-span-1"
          >
            <Select autoComplete="address-level1" className={h} {...register('state')}>
              <option value="">Choose a state</option>
              {STATE_OPTIONS.map((s) => (
                <option key={s.code} value={s.name}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Pincode" required error={errors.pincode?.message}>
            <Input
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              className={h}
              {...register('pincode')}
            />
          </Field>
        </div>
        <Checkbox
          label="Make this my default address"
          className="text-sm md:text-[15px]"
          {...register('isDefault')}
        />
        <div className="flex flex-col gap-3 md:flex-row">
          <Button type="submit" className="w-full md:w-auto" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : submitLabel}
          </Button>
          {onCancel && (
            <Button
              variant="outline"
              className="-mt-1.5 w-full md:mt-0 md:w-auto"
              onClick={onCancel}
            >
              Cancel
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
