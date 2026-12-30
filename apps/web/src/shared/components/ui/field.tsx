import type { LabelHTMLAttributes, ReactNode } from 'react';

import { cn } from '../../lib/cn';

export interface FieldProps {
  children: ReactNode;
  className?: string;
}

export function Field({ children, className }: FieldProps) {
  return <div className={cn('flex flex-col gap-1.5', className)}>{children}</div>;
}

export function FieldLabel({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('text-sm font-semibold text-foreground', className)} {...props} />;
}

export function FieldHint({ children, className }: FieldProps) {
  return <p className={cn('text-xs text-muted-foreground', className)}>{children}</p>;
}

export function FieldError({ message }: { message?: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="text-xs font-medium text-destructive">
      {message}
    </p>
  );
}
