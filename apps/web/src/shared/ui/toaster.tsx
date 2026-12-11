import { Toaster as Sonner, type ToasterProps } from 'sonner';

/** O tema chega por `theme`: `shared/` não conhece `features/theme` (ver `AppToaster`). */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast: '!rounded-xl !border-border !bg-popover !text-popover-foreground !shadow-soft',
        },
      }}
      {...props}
    />
  );
}
