// "Buddy": a friendly speech bubble with eyes and headphones (chat + listening). Original artwork.
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#2563eb" />
      <path d="M16 22h32a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H29l-9 8v-8h-4a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6Z" fill="#fff" />
      <path d="M13 36C13 22 21 15 32 15S51 22 51 36" fill="none" stroke="#fbbf24" strokeWidth="3.2" strokeLinecap="round" />
      <rect x="8.5" y="32" width="7" height="12" rx="3.5" fill="#f59e0b" />
      <rect x="48.5" y="32" width="7" height="12" rx="3.5" fill="#f59e0b" />
      <g className="buddy-eye"><ellipse cx="25" cy="34" rx="3" ry="3.6" fill="#1e3a8a" /><circle cx="26" cy="32.8" r="1" fill="#fff" /></g>
      <g className="buddy-eye"><ellipse cx="39" cy="34" rx="3" ry="3.6" fill="#1e3a8a" /><circle cx="40" cy="32.8" r="1" fill="#fff" /></g>
      <ellipse cx="21" cy="40" rx="2.6" ry="1.6" fill="#fda4af" opacity=".7" />
      <ellipse cx="43" cy="40" rx="2.6" ry="1.6" fill="#fda4af" opacity=".7" />
      <path d="M27 40c1.6 2.6 8.4 2.6 10 0" fill="none" stroke="#1e3a8a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
