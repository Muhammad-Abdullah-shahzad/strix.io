/** Building blocks for the editor's side panel: a scrolling body, a footer for actions, labelled blocks. */
import { useId } from "react";
import { cn } from "@/lib/utils";

export function PanelLayout({
  children,
  footer,
  className,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-5 pb-6", className)}>
        {children}
      </div>
      {footer && <div className="shrink-0 border-t border-border bg-background/60 px-6 py-4">{footer}</div>}
    </div>
  );
}

/** A labelled block: a quiet sentence-case label over its content, with an optional action on the right. */
export function Block({
  label,
  action,
  children,
  className,
}: {
  label: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("mt-6 first:mt-0", className)}>
      <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
        <h3 id={id} className="text-[13px] text-muted-foreground">
          {label}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}
