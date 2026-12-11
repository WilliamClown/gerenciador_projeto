import { PROJECT_COLORS, type ProjectColor } from '@gerenciador/shared';
import { cn } from '@/shared/lib/cn';
import { PROJECT_COLOR_CLASSES, PROJECT_COLOR_LABELS } from '@/shared/lib/labels';

export function ProjectColorPicker({
  value,
  onChange,
}: {
  value: ProjectColor;
  onChange: (color: ProjectColor) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm leading-none font-medium">Cor</legend>
      <div className="flex flex-wrap gap-2">
        {PROJECT_COLORS.map((color) => (
          <label
            key={color}
            className={cn(
              'relative flex size-8 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 hover:scale-110 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-card',
              PROJECT_COLOR_CLASSES[color],
              value === color && 'ring-2 ring-foreground ring-offset-2 ring-offset-card',
            )}
          >
            <input
              type="radio"
              name="project-color"
              value={color}
              checked={value === color}
              onChange={() => onChange(color)}
              className="sr-only"
              aria-label={PROJECT_COLOR_LABELS[color]}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
