import type { ReactNode } from 'react';

/** Native <details>; the ▸/▾ marker is drawn in CSS. */
export function Collapsible({ title, open, children, className }: { title: ReactNode; open?: boolean; children: ReactNode; className?: string }) {
  return (
    <details className={`coll${className ? ` ${className}` : ''}`} open={open}>
      <summary>{title}</summary>
      <div className="coll-body">{children}</div>
    </details>
  );
}
