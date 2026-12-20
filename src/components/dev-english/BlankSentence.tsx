import React from 'react';
import { inputClass, typingProps } from './ui';

interface Props {
  /** Text around the blanks: one more part than there are blanks. */
  parts: string[];
  values: string[];
  onChange: (values: string[]) => void;
  /** Set once the answer is checked. */
  results: boolean[] | null;
  /** Width of each blank in characters. */
  widths?: number[];
  hints?: string[];
  /** Leave off when there is something to read or hear first: focusing scrolls the page down to the blank. */
  autoFocus?: boolean;
}

/** An English sentence with blanks to type in. Must sit inside a form. */
export function BlankSentence({ parts, values, onChange, results, widths, hints, autoFocus = false }: Props) {
  return (
    <p className="text-lg leading-loose text-slate-100" lang="en">
      {parts.map((part, at) => (
        <React.Fragment key={at}>
          {part}
          {at < values.length && (
            <input
              {...typingProps}
              autoFocus={autoFocus && at === 0}
              aria-label={`Chỗ trống ${at + 1}`}
              placeholder={hints?.[at]}
              readOnly={results !== null}
              value={values[at]}
              onChange={(event) => onChange(values.map((value, k) => (k === at ? event.target.value : value)))}
              style={{ width: `${widths?.[at] ?? 14}ch` }}
              className={`${inputClass} mx-1 inline-block max-w-full !px-3 !py-1.5 ${
                results === null ? '' : results[at] ? '!border-emerald-500' : '!border-rose-500'
              }`}
            />
          )}
        </React.Fragment>
      ))}
    </p>
  );
}
