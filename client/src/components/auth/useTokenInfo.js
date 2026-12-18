import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** Checks an email link on load: { email } when valid, error when expired or used. */
export function useTokenInfo(token, purpose) {
  return useQuery({
    queryKey: ['token-info', purpose, token],
    queryFn: () => api.post('/auth/token-info', { token, purpose }),
    enabled: /^[a-f0-9]{64}$/.test(token ?? ''),
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
  });
}
