import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AccountLayout } from '@/components/account/AccountLayout';
import { AddressForm } from '@/components/account/AddressForm';
import { PageMeta } from '@/components/common/PageMeta';
import { PageSpinner } from '@/components/common/RequireAuth';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { formatPhone } from '@/lib/format';
import { cn } from '@/lib/utils';

export const addressesKey = ['me', 'addresses'];

export function useAddresses() {
  return useQuery({
    queryKey: addressesKey,
    queryFn: () => api.get('/me/addresses'),
    select: (d) => d.addresses,
  });
}

const actionClass =
  'h-11 border-0 bg-transparent px-1 font-sans text-sm font-medium text-propolis underline underline-offset-4 hover:text-amber md:h-9 md:text-[13px] md:underline-offset-[3px]';

function AddressCard({ address: a, onEdit, onChanged }) {
  const [confirming, setConfirming] = useState(false);
  const remove = useMutation({
    mutationFn: () => api.delete(`/me/addresses/${a.id}`),
    onSuccess: (data) => {
      onChanged(data.addresses);
      toast('Address deleted');
    },
    onError: (err) => toast.error(err.message),
  });
  const makeDefault = useMutation({
    mutationFn: () => api.post(`/me/addresses/${a.id}/default`),
    onSuccess: (data) => {
      onChanged(data.addresses);
      toast('Saved');
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <article
      className={cn(
        'flex flex-col gap-2.5 rounded-card bg-surface p-[18px] md:gap-3.5 md:p-6',
        a.isDefault ? 'shadow-[inset_0_0_0_2px_var(--color-honey)]' : 'shadow-ring',
      )}
    >
      <div className="flex items-center gap-2 md:gap-2.5">
        <strong className="text-[15px] md:text-base">{a.fullName}</strong>
        {a.isDefault && (
          <span className="rounded-full bg-honey px-[7px] py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase md:px-2 md:py-[3px] md:text-[11px]">
            Default
          </span>
        )}
      </div>
      <p className="m-0 text-[13px] leading-[1.6] text-propolis-line md:text-sm md:leading-[1.65]">
        {[a.line1, a.line2].filter(Boolean).join(', ')}
        <br className="hidden md:block" />
        <span className="md:hidden"> · </span>
        {a.landmark && (
          <>
            Landmark: {a.landmark}
            <br className="hidden md:block" />
            <span className="md:hidden"> · </span>
          </>
        )}
        {a.city}, {a.state} {a.pincode}
        <br className="hidden md:block" />
        <span className="md:hidden"> · </span>
        Mobile {formatPhone(a.phone)}
      </p>
      <div className="flex flex-wrap items-center gap-3.5 border-t border-line md:gap-4 md:pt-1.5">
        {confirming ? (
          <>
            <span className="text-sm">Delete this address?</span>
            <button
              type="button"
              className={cn(actionClass, 'text-error')}
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
            >
              Yes, delete
            </button>
            <button type="button" className={actionClass} onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </>
        ) : (
          <>
            <button type="button" className={actionClass} onClick={onEdit}>
              Edit
            </button>
            <button
              type="button"
              className={cn(actionClass, 'text-error')}
              onClick={() => setConfirming(true)}
            >
              Delete
            </button>
            {!a.isDefault && (
              <button
                type="button"
                className={actionClass}
                onClick={() => makeDefault.mutate()}
                disabled={makeDefault.isPending}
              >
                Set as default
              </button>
            )}
          </>
        )}
      </div>
    </article>
  );
}

export default function Addresses() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: addresses, isPending, isError, refetch } = useAddresses();
  const [editing, setEditing] = useState(null); // address being edited, or null
  const [formKey, setFormKey] = useState(0);

  const setList = (list) => qc.setQueryData(addressesKey, { addresses: list });

  const save = async (values) => {
    if (editing) {
      const data = await api.patch(`/me/addresses/${editing.id}`, values);
      setList(data.addresses);
      setEditing(null);
    } else {
      const data = await api.post('/me/addresses', values);
      setList(data.addresses);
    }
    setFormKey((k) => k + 1);
    toast('Address saved');
  };

  const full = (addresses?.length ?? 0) >= 5;

  return (
    <AccountLayout title="Addresses">
      <PageMeta title="Addresses" noindex />
      {isPending ? (
        <PageSpinner />
      ) : isError ? (
        <div className="flex flex-col items-start gap-3 rounded-card bg-wax p-7">
          <p className="m-0">Something went wrong. Try again.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          {addresses.length === 0 ? (
            <div className="flex flex-col items-start gap-2.5 rounded-card bg-wax p-7 md:p-12">
              <p className="font-display m-0 text-[22px] md:text-[26px]">No saved addresses yet.</p>
              <span className="hidden text-[15px] text-muted md:inline">
                Add one to check out faster.
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-[18px] md:grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] md:gap-4">
              {addresses.map((a) => (
                <AddressCard
                  key={a.id}
                  address={a}
                  onChanged={setList}
                  onEdit={() => {
                    setEditing(a);
                    setFormKey((k) => k + 1);
                    requestAnimationFrame(() =>
                      document.getElementById('h-address-form')?.scrollIntoView({ block: 'start' }),
                    );
                  }}
                />
              ))}
            </div>
          )}
          {full && !editing && (
            <span className="text-[13px] text-muted md:text-sm">
              You can save up to 5 addresses.
            </span>
          )}
          {(!full || editing) && (
            <AddressForm
              key={formKey}
              initial={editing ?? undefined}
              title={editing ? 'Edit address' : 'Add address'}
              defaultName={addresses.length === 0 ? user.name : ''}
              onSave={save}
              onCancel={
                editing
                  ? () => {
                      setEditing(null);
                      setFormKey((k) => k + 1);
                    }
                  : () => setFormKey((k) => k + 1)
              }
            />
          )}
        </>
      )}
    </AccountLayout>
  );
}
