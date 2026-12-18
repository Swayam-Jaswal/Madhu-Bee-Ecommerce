// Line icons copied from the designs (1.6–1.8 px stroke, round caps).
const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  'aria-hidden': true,
  focusable: false,
};

export const SearchIcon = ({ size = 18, ...p }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.7" strokeLinecap="round" {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);
export const UserIcon = ({ size = 20, ...p }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.6" strokeLinecap="round" {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
  </svg>
);
export const BagIcon = ({ size = 22, ...p }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.6" strokeLinejoin="round" {...p}>
    <path d="M5 8h14l-1 13H6L5 8z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </svg>
);
export const MenuIcon = ({ size = 24, ...p }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.6" strokeLinecap="round" {...p}>
    <path d="M4 7h16M4 12h16M4 17h10" />
  </svg>
);
export const CloseIcon = ({ size = 22, ...p }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.7" strokeLinecap="round" {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
export const ChevronDownIcon = ({ size = 16, ...p }) => (
  <svg
    {...base}
    width={size}
    height={size}
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...p}
  >
    <path d="M6 9l6 6 6-6" />
  </svg>
);
export const ChevronRightIcon = ({ size = 16, ...p }) => (
  <svg
    {...base}
    width={size}
    height={size}
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...p}
  >
    <path d="M9 6l6 6-6 6" />
  </svg>
);
export const InstagramIcon = ({ size = 20, ...p }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.6" {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.3" cy="6.7" r=".6" fill="currentColor" />
  </svg>
);
export const FacebookIcon = ({ size = 20, ...p }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.6" strokeLinejoin="round" {...p}>
    <path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z" />
  </svg>
);
export const WhatsAppIcon = ({ size = 20, strokeWidth = 1.6, ...p }) => (
  <svg {...base} width={size} height={size} strokeWidth={strokeWidth} strokeLinejoin="round" {...p}>
    <path d="M4 20l1.4-4A8 8 0 1 1 8.2 19z" />
    <path d="M9 9.2c.4 2.4 2.6 4.6 5 5l1-1.2-1.6-1-1 .6c-.8-.4-1.4-1-1.8-1.8l.6-1-1-1.6z" />
  </svg>
);
export const LockIcon = ({ size = 16, ...p }) => (
  <svg {...base} width={size} height={size} strokeWidth="1.6" {...p}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);
export const GoogleIcon = ({ size = 20 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"
    />
    <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z" />
    <path
      fill="#EA4335"
      d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"
    />
  </svg>
);
