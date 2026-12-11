import type { ProjectColor } from '@gerenciador/shared';
import { cn } from '@/shared/lib/cn';
import { PROJECT_COLOR_CLASSES } from '@/shared/lib/labels';

export function ProjectColorDot({ color, className }: { color: ProjectColor; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block size-3 shrink-0 rounded-full',
        PROJECT_COLOR_CLASSES[color],
        className,
      )}
    />
  );
}
