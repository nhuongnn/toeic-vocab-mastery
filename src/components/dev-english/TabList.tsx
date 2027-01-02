import React, { useRef } from 'react';

const tabId = (name: string, id: string) => `${name}-tab-${id}`;
const panelId = (name: string, id: string) => `${name}-panel-${id}`;

/** For the element that holds what a tab shows. */
export const getPanelProps = (name: string, id: string, active: string) => ({
  role: 'tabpanel',
  id: panelId(name, id),
  'aria-labelledby': tabId(name, id),
  hidden: id !== active,
});

/** A row of tabs. `name` sets it apart from other rows on the page. */
export function TabList<T extends string>({
  name,
  label,
  tabs,
  active,
  onChange,
}: {
  name: string;
  label: string;
  tabs: readonly { id: T; label: string }[];
  active: T;
  onChange: (id: T) => void;
}) {
  const buttons = useRef<Partial<Record<T, HTMLButtonElement | null>>>({});
  const onKeyDown = (event: React.KeyboardEvent) => {
    const at = tabs.findIndex(({ id }) => id === active);
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const { id } = tabs[(next + tabs.length) % tabs.length];
    onChange(id);
    buttons.current[id]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex overflow-x-auto border-b border-slate-800 sm:gap-2">
      {tabs.map(({ id, label: text }) => (
        <button
          key={id}
          ref={(button) => {
            buttons.current[id] = button;
          }}
          type="button"
          role="tab"
          id={tabId(name, id)}
          aria-selected={id === active}
          aria-controls={panelId(name, id)}
          tabIndex={id === active ? 0 : -1}
          onClick={() => onChange(id)}
          className={`h-11 shrink-0 grow whitespace-nowrap border-b-2 px-1 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500 sm:grow-0 sm:px-3 sm:text-sm ${
            id === active ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
