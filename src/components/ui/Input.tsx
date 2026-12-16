import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string;
  /** Called 150 ms after the last keystroke (and on blur). */
  onCommit: (value: string) => void;
  delay?: number;
  invalid?: boolean;
};

/** Sunken text input that keeps typing smooth and commits debounced. */
export function TextInput({ value, onCommit, delay = 150, invalid, className, onBlur, ...rest }: Props) {
  const [local, setLocal] = useState(value);
  const sent = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const commit = useRef(onCommit);
  commit.current = onCommit;

  // Follow outside changes (clear all, fragment links).
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value;
      setLocal(value);
    }
  }, [value]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const flush = (v: string) => {
    clearTimeout(timer.current);
    if (v !== sent.current) {
      sent.current = v;
      commit.current(v);
    }
  };

  return (
    <input
      {...rest}
      className={`sunken${invalid ? ' invalid' : ''}${className ? ` ${className}` : ''}`}
      aria-invalid={invalid || undefined}
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      value={local}
      onChange={(e) => {
        const v = e.target.value;
        setLocal(v);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => flush(v), delay);
      }}
      onBlur={(e) => {
        flush(e.target.value);
        onBlur?.(e);
      }}
    />
  );
}
