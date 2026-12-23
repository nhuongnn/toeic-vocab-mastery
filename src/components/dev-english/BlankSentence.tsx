'use client';

import React, { useEffect, useRef } from 'react';
import { focusField, inputClass, typingProps } from './ui';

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
  /** Put the cursor in the first blank when the sentence appears. */
  autoFocus?: boolean;
}

/** An English sentence with blanks to type in. Must sit inside a form. */
export function BlankSentence({ parts, values, onChange, results, widths, hints, autoFocus = false }: Props) {
  const firstRef = useRef<HTMLInputElement>(null);

  // React's own autoFocus would scroll the blank to the middle of the screen, past the text above it.
  useEffect(() => {
    if (autoFocus) focusField(firstRef.current);
  }, [autoFocus]);

  return (
    <p className="text-lg leading-loose text-slate-100" lang="en">
      {parts.map((part, at) => (
        <React.Fragment key={at}>
          {part}
          {at < values.length && (
            <input
              {...typingProps}
              ref={at === 0 ? firstRef : undefined}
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
