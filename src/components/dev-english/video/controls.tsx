import React from 'react';

/** Small controls of the video pages. Every icon has a name for screen readers, shown as a tooltip as well. */

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500';
const QUIET = 'text-slate-400 hover:bg-slate-800 hover:text-slate-200';
const ON = 'bg-indigo-500/15 text-indigo-400';

/** Also for links that look like these buttons. Bigger on touch screens. */
export const iconClass = `inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors pointer-coarse:h-10 pointer-coarse:min-w-10 disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS}`;
export const quietIconClass = `${iconClass} ${QUIET}`;

export function IconButton({
  label,
  hint,
  on = false,
  className = '',
  children,
  ...props
}: ButtonProps & {
  label: string;
  /** Added to the tooltip: the key that does the same, or what to expect. */
  hint?: string;
  on?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={hint ? `${label} (${hint})` : label}
      className={`${iconClass} ${on ? ON : QUIET} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/** A setting that is on or off. */
export function Chip({ on, className = '', ...props }: ButtonProps & { on: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-medium transition-colors pointer-coarse:h-9 ${FOCUS} ${
        on ? ON : QUIET
      } ${className}`}
      {...props}
    />
  );
}

/** One of a few, side by side in one frame. */
export function Segments<T extends string | number>({
  label,
  options,
  value,
  onChange,
  fill = false,
}: {
  label: string;
  options: readonly { id: T; label: React.ReactNode }[];
  value: T;
  onChange: (id: T) => void;
  /** Take the whole width. */
  fill?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className={`${fill ? 'flex' : 'inline-flex'} gap-0.5 rounded-xl border border-slate-800 bg-slate-900 p-0.5`}>
      {options.map(({ id, label: text }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className={`h-8 whitespace-nowrap rounded-[10px] font-medium tabular-nums transition-colors pointer-coarse:h-9 ${FOCUS} ${
            fill ? 'min-w-0 flex-auto px-2 text-sm' : 'px-2 text-xs'
          } ${id === value ? ON : QUIET}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function SmallButton({ className = '', ...props }: ButtonProps) {
  return <button type="button" className={`${quietIconClass} border border-slate-700 px-3 ${className}`} {...props} />;
}
