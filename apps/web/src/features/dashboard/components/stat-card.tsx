import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Card } from '@/shared/ui/card';

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'default',
  hint,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  tone?: 'default' | 'danger' | 'success' | 'primary';
  hint?: string;
}) {
  return (
    <Card className="flex flex-col gap-3 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-muted-foreground">{label}</h3>
        <span
          aria-hidden
          className={cn(
            'flex size-9 items-center justify-center rounded-lg [&_svg]:size-4',
            tone === 'default' && 'bg-secondary text-secondary-foreground',
            tone === 'primary' && 'bg-accent text-accent-foreground',
            tone === 'success' && 'bg-success/15 text-success',
            tone === 'danger' && 'bg-destructive/15 text-destructive',
          )}
        >
          <Icon />
        </span>
      </div>
      <p className="text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}
