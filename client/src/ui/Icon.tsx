const PATHS = {
  // Üç mermi
  fire: 'M3 21v-9c0-3 1-5 2.5-7C7 7 8 9 8 12v9zM3 17h5M9.5 21v-9c0-3 1-5 2.5-7c1.5 2 2.5 4 2.5 7v9zM9.5 17h5M16 21v-9c0-3 1-5 2.5-7C20 7 21 9 21 12v9zM16 17h5',
  scope: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16M12 1v7M12 16v7M1 12h7M16 12h7',
  reload: 'M19.5 12a7.5 7.5 0 1 1-2.4-5.5M20 3v5h-5',
  cart: 'M2 4h3l2.6 11h10.6L21 7.5H6M9 18.2a1.3 1.3 0 1 0 0 2.6a1.3 1.3 0 0 0 0-2.6M17 18.2a1.3 1.3 0 1 0 0 2.6a1.3 1.3 0 0 0 0-2.6',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2.5',
  medkit: 'M3 8h18v12H3zM8.5 8V4.5h7V8M12 10.8v6.4M8.8 14h6.4',
  gear: 'M9.4 5.1L10.0 2.0L14.0 2.0L14.6 5.1L15.1 5.3L17.6 3.5L20.5 6.4L18.7 8.9L18.9 9.4L22.0 10.0L22.0 14.0L18.9 14.6L18.7 15.1L20.5 17.6L17.6 20.5L15.1 18.7L14.6 18.9L14.0 22.0L10.0 22.0L9.4 18.9L8.9 18.7L6.4 20.5L3.5 17.6L5.3 15.1L5.1 14.6L2.0 14.0L2.0 10.0L5.1 9.4L5.3 8.9L3.5 6.4L6.4 3.5L8.9 5.3ZM12 8.8a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 0 0 0-6.4',
} as const;

export function Icon({ name, className = '' }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
