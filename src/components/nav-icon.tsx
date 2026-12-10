/** Small stroke icons (24px grid) for the sidebar menus. */
const ICONS: Record<string, string> = {
  dashboard: "M3 13h8V3H3zM13 21h8v-6h-8zM13 3v6h8V3zM3 21h8v-6H3z",
  listing: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  jobs: "M3 7h18v13H3zM8 7V4h8v3M3 13h18",
  orders: "M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4zM3 6h18M16 10a4 4 0 01-8 0",
  payments: "M2 6h20v12H2zM2 10h20M6 15h4",
  reviews: "M12 2l3 6 7 1-5 5 1.2 7L12 18l-6.2 3L7 14 2 9l7-1z",
  wallet: "M3 7a2 2 0 012-2h14v4M3 7v11a2 2 0 002 2h16V9H5a2 2 0 01-2-2zM16 14.5h.01",
  messages: "M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z",
  profile: "M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z",
  password: "M5 11h14v10H5zM8 11V7a4 4 0 018 0v4M12 15v2",
  guide: "M4 19.5A2.5 2.5 0 016.5 17H20M4 19.5A2.5 2.5 0 006.5 22H20V2H6.5A2.5 2.5 0 004 4.5zM9 7h7M9 11h5",
  dot: "M12 12h.01",
  chevron: "M9 6l6 6-6 6",
};

export function NavIcon({ name, className }: { name: string; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name] ?? ICONS.dot} />
    </svg>
  );
}
