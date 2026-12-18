const base = {
  viewBox: '0 0 24 24',
  width: 20,
  height: 20,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  'aria-hidden': true,
};

export const ProfileIcon = () => (
  <svg {...base} strokeLinecap="round">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
  </svg>
);
export const OrdersIcon = () => (
  <svg {...base} strokeLinejoin="round">
    <path d="M3 7l9-4 9 4v10l-9 4-9-4z" />
    <path d="M3 7l9 4 9-4M12 11v10" />
  </svg>
);
export const PinIcon = () => (
  <svg {...base} strokeLinejoin="round">
    <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
    <circle cx="12" cy="9" r="2.5" />
  </svg>
);
export const LogoutIcon = () => (
  <svg {...base} strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" />
  </svg>
);
