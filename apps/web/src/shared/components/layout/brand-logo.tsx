import { cn } from '../../lib/cn';

export interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className }: BrandLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg viewBox="0 0 36 36" className="size-9 shrink-0" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="32" height="32" rx="10" fill="#FF4757" />
        <rect x="7" y="7" width="11" height="11" rx="3.5" fill="#FFCF33" />
        <rect x="20" y="7" width="9" height="9" rx="4.5" fill="#34D399" />
        <path
          d="M11 23.5L15.5 27.5L26 17.5"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="font-display text-xl font-extrabold tracking-tight text-foreground">
        Tudu<span className="text-primary">.</span>
      </span>
    </span>
  );
}
