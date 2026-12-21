import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { toast } from 'sonner';
export const useCart = create(
  persist(
    (set, get) => ({
      items: [],
      couponCode: null,
      open: false,
      show: (open) => set({ open }),
      coupon: (couponCode) => set({ couponCode }),
      replace: (items) => set({ items }),
      clear: () => set({ items: [], couponCode: null, open: false }),
      change: (id, qty) =>
        set({
          items: get()
            .items.map((i) => (i.variantId === id ? { ...i, qty } : i))
            .filter((i) => i.qty > 0),
        }),
      add: (productId, variantId, qty = 1, open = true) => {
        const items = get().items;
        const line = items.find((x) => x.variantId === variantId);
        if (!line && items.length >= 20) {
          toast.error('Your cart holds up to 20 different items.');
          return false;
        }
        if (line) get().change(variantId, Math.min(10, line.qty + qty));
        else set({ items: [...items, { productId, variantId, qty }] });
        set({ open });
        return true;
      },
    }),
    { name: 'mb-cart', partialize: ({ items, couponCode }) => ({ items, couponCode }) },
  ),
);
