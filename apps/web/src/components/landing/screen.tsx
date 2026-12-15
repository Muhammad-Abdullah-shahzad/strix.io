/**
 * One landing section: exactly one screen tall, content centred and sized to fit (landing.css .lp-screen),
 * over the page's night sky: faint drifting stars and a fine pixel mesh, like akai.run. Pass `sky={false}` for a section
 * that paints its own background.
 */
import { cn } from "@/lib/utils";
import { Sky } from "./sky";

export function Screen({
  id,
  label,
  sky = true,
  className,
  children,
}: {
  id: string;
  /** The id of the section's heading, for aria-labelledby. */
  label?: string;
  sky?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={label} className={cn("lp-screen", className)}>
      {sky && (
        <div aria-hidden className="lp-sky -z-10">
          <Sky />
          <div className="lp-mesh" />
        </div>
      )}
      {children}
    </section>
  );
}
