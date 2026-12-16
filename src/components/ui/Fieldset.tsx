import type { ReactNode } from 'react';

/** Numbered form group with a navy legend: "1. SERVICE". */
export function Fieldset({ n, title, children, id }: { n: number; title: string; children: ReactNode; id?: string }) {
  return (
    <fieldset className="group" id={id}>
      <legend>
        {n}. {title}
      </legend>
      {children}
    </fieldset>
  );
}
