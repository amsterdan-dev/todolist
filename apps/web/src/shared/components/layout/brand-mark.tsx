export interface BrandMarkProps {
  readonly className?: string;
}

export function BrandMark({ className = 'size-8' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect x="4" y="6" width="30" height="30" rx="9" fill="#F59E0B" />
      <rect x="7" y="4" width="30" height="30" rx="9" fill="#2563EB" />
      <circle cx="31" cy="10" r="3.5" fill="#F43F5E" />
      <path
        d="M14.5 19.5L19.2 24.2L28.5 14.5"
        stroke="#FFFDF7"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
