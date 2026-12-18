import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000, // catalog data (spec §18); settings override to 5 min
      refetchOnWindowFocus: false,
      retry: (count, err) => (err?.status === 0 || err?.status >= 500) && count < 2,
    },
    mutations: { retry: false },
  },
});
