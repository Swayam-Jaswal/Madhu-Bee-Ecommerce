import { useGet } from '@/components/Store';
// Main navigation: Shop · each active category · Our story · Candle care (pages doc, Header).
// Categories join this list in M3 (GET /api/categories).
export function useNavItems() {
  const categories = useGet('/categories').data ?? [];
  return [
    { label: 'Shop', to: '/shop', end: true },
    ...categories.map((c) => ({ label: c.name, to: `/shop/${c.slug}` })),
    { label: 'Our story', to: '/about' },
    { label: 'Candle care', to: '/candle-care' },
  ];
}
