import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode };

/** Win98-style beveled push button. */
export function BevelButton({ className, children, ...rest }: Props) {
  return (
    <button type="button" className={`bevel${className ? ` ${className}` : ''}`} {...rest}>
      {children}
    </button>
  );
}

/** Beveled toggle: a real button with aria-pressed; pressed = inset + bold. */
export function Toggle({ pressed, className, children, ...rest }: Props & { pressed: boolean }) {
  return (
    <button type="button" aria-pressed={pressed} className={`bevel toggle${className ? ` ${className}` : ''}`} {...rest}>
      {children}
    </button>
  );
}

/** A text-link style button: [copy], [clear], [show]. */
export function LinkButton({ className, children, ...rest }: Props) {
  return (
    <button type="button" className={`linkbtn${className ? ` ${className}` : ''}`} {...rest}>
      {children}
    </button>
  );
}
