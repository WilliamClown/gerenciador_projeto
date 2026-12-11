import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';
import { fieldStyles } from './field-styles';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldStyles, 'h-10', className)} {...props} />;
}
