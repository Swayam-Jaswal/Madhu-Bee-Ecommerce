import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const authKey = ['auth', 'me'];

/** The signed-in user (GET /api/auth/me never 401s; it returns { user: null }). */
export function useAuth() {
  const q = useQuery({
    queryKey: authKey,
    queryFn: ({ signal }) => api.get('/auth/me', { signal }),
    staleTime: 5 * 60_000,
    select: (d) => d.user,
  });
  return {
    user: q.data ?? null,
    isLoading: q.isPending,
    isAdmin: q.data?.role === 'admin',
    refetch: q.refetch,
  };
}

/** After a call that logs in or changes the user: put the fresh user in the cache. */
export function useSetUser() {
  const qc = useQueryClient();
  return (user) => {
    const previous = qc.getQueryData(authKey)?.user;
    qc.setQueryData(authKey, { user });
    if (!user || previous?.id !== user.id)
      qc.removeQueries({
        predicate: ({ queryKey: [key, path] }) =>
          key === 'me' ||
          key === 'quote' ||
          (key === 'store' && (/^\/(orders|admin)/.test(path) || path.includes('preview=1'))),
      });
  };
}

export function useLogout() {
  const setUser = useSetUser();
  return useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSettled: () => setUser(null),
  });
}

/** Safe in-app redirect target from ?next= (never another site). */
export function safeNext(next, fallback = '/account') {
  return typeof next === 'string' &&
    next.startsWith('/') &&
    !next.startsWith('//') &&
    !next.startsWith('/\\')
    ? next
    : fallback;
}
