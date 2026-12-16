import type { WarningType } from '../../schema';
import { Html } from '../ui/Html';

const LABEL: Record<WarningType, string> = {
  oscp: '!! OSCP',
  lockout: '!! lockout',
  destructive: '!! destructive',
  noisy: '!! noisy',
  info: '-- note',
};

export function Warning({ type, html }: { type: WarningType; html: string }) {
  return (
    <div className={`warn warn-${type}`} role="note">
      <span className="warn-label">{LABEL[type]}</span> <Html inline html={html} />
    </div>
  );
}
