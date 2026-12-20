import React from 'react';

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
export function Choice({ selected, className = '', ...props }: ButtonProps & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`min-h-10 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS} ${
        selected
          ? 'border-indigo-500 bg-indigo-600 text-white'
          : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
      } ${className}`}
      {...props}
    />
  );
}

export function Panel({ className = '', ...props }: React.HTMLAttributes<HTMLElement>) {
  return <section className={`rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6 ${className}`} {...props} />;
}

export const inputClass =
  'w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30';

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
