import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const settingsQuery = {
  queryKey: ['settings', 'public'],
  queryFn: ({ signal }) => api.get('/settings/public', { signal }),
  staleTime: 5 * 60_000, // spec §18
};

/** Public store settings from GET /api/settings/public. */
export function useSettings() {
  return useQuery(settingsQuery);
}
