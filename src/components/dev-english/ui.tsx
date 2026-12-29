import React from 'react';
import { ChevronRight } from 'lucide-react';

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';

export function PrimaryButton({ className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS} ${className}`}
      {...props}
    />
  );
}

export function SecondaryButton({ className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS} ${className}`}
      {...props}
    />
  );
}

/** A choice that stays selected: speed, reason, rating. */
export function Choice({
  selected,
  shortcut,
  className = '',
  children,
  ...props
}: ButtonProps & { selected: boolean; shortcut?: string }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-keyshortcuts={shortcut}
      className={`min-h-10 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS} ${
        selected
          ? 'border-indigo-500 bg-indigo-600 text-white'
          : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
      } ${className}`}
      {...props}
    >
      {shortcut && (
        <kbd aria-hidden="true" className="mr-2 hidden rounded border border-current px-1.5 font-mono text-xs opacity-60 pointer-fine:inline-block">
          {shortcut}
        </kbd>
      )}
      {children}
    </button>
  );
}

/** Shortcuts of the screen. Left out on touch screens, which have no keyboard to press them on. */
export function KeyHints({ hints }: { hints: [keys: string, label: string][] }) {
  return (
    <p className="hidden flex-wrap gap-x-5 gap-y-1 text-sm text-slate-500 pointer-fine:flex">
      {hints.map(([keys, label]) => (
        <span key={keys}>
          <kbd className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-300">{keys}</kbd>{' '}
          {label}
        </span>
      ))}
    </p>
  );
}

export function Panel({ className = '', ...props }: React.HTMLAttributes<HTMLElement>) {
  return <section className={`rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6 ${className}`} {...props} />;
}

/** A part of a long list that opens on demand. */
export function Fold({
  title,
  note,
  open,
  children,
}: {
  title: React.ReactNode;
  note?: React.ReactNode;
  /** Open at first. */
  open?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={open} className="group">
      <summary
        className={`flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg py-2 [&::-webkit-details-marker]:hidden ${FOCUS}`}
      >
        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-90" />
        <h2 className="min-w-0 flex-1 text-base font-semibold text-slate-100">{title}</h2>
        {note && <span className="shrink-0 text-sm tabular-nums text-slate-400">{note}</span>}
      </summary>
      <div className="pb-4 pt-2">{children}</div>
    </details>
  );
}

export const inputClass =
  'w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30';

/** Puts the cursor in a field, scrolling no further than needed so the text above it stays in view. */
export function focusField(field: HTMLElement | null) {
  if (!field) return;
  field.focus({ preventScroll: true });
  field.scrollIntoView({ block: 'nearest' });
}

/** For buttons used while typing, such as play: a click leaves the cursor where it was. */
export const keepFocus = {
  onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
};

/** English typed by the learner must not be fixed by the keyboard. */
export const typingProps = {
  autoCapitalize: 'off',
  autoComplete: 'off',
  autoCorrect: 'off',
  spellCheck: false,
  lang: 'en',
} as const;

export function StepTitle({ title, note }: { title: string; note?: string }) {
  return (
    <div className="space-y-1">
      <h2 className="text-xl font-bold text-slate-100">{title}</h2>
      {note && <p className="text-sm leading-relaxed text-slate-400">{note}</p>}
    </div>
  );
}

export function Verdict({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className={`rounded-xl border p-4 text-sm leading-relaxed text-slate-200 ${
        ok ? 'border-emerald-500/30 bg-emerald-950/40' : 'border-rose-500/30 bg-rose-950/40'
      }`}
    >
      {children}
    </div>
  );
}
