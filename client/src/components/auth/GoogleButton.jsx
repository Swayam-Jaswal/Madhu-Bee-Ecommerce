import { useEffect, useRef, useState } from 'react';
import { GOOGLE_CLIENT_ID, loadGoogle } from '@/lib/google';
import { api } from '@/lib/api';

// "Continue with Google": Google renders its own button (pages doc: provided by Google, not
// designed here). Hidden entirely when VITE_GOOGLE_CLIENT_ID is not set.
export function GoogleButton({ onSuccess, onError }) {
  const ref = useRef(null);
  const handlers = useRef({ onSuccess, onError });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    handlers.current = { onSuccess, onError };
  });

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;
    loadGoogle()
      .then((google) => {
        if (cancelled || !ref.current) return;
        google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          ux_mode: 'popup',
          callback: async ({ credential }) => {
            try {
              const { user } = await api.post('/auth/google', { credential });
              handlers.current.onSuccess?.(user);
            } catch (err) {
              handlers.current.onError?.(err);
            }
          },
        });
        const width = Math.min(400, Math.max(200, ref.current.offsetWidth || 400));
        google.accounts.id.renderButton(ref.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          logo_alignment: 'center',
          width,
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (!GOOGLE_CLIENT_ID || failed) return null;
  return <div ref={ref} className="flex min-h-11 w-full justify-center" />;
}

export function OrDivider() {
  if (!GOOGLE_CLIENT_ID) return null;
  return (
    <div className="flex items-center gap-3.5 text-[13px] text-muted">
      <span className="h-px flex-1 bg-line" />
      or
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
