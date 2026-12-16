import { useMemo } from 'react';
import { content } from '../../content';
import { useDispatch } from '../../hooks/useAppState';
import type { Action } from '../../lib/state';
import { BevelButton } from '../ui/Bevel';
import { Html } from '../ui/Html';

const EXAMPLES: { label: string; actions: Action[] }[] = [
  { label: 'SMB anonymous', actions: [{ type: 'setServices', ids: ['smb'] }, { type: 'setAuth', value: 'anon' }] },
  { label: 'IMAP login', actions: [{ type: 'setServices', ids: ['imap'] }, { type: 'setAuth', value: 'creds' }] },
  { label: 'FTP anonymous', actions: [{ type: 'setServices', ids: ['ftp'] }, { type: 'setAuth', value: 'anon' }] },
];

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Tips are plain text with `code` spans. */
function tipHtml(t: string) {
  return escapeHtml(t).replace(/`([^`]+)`/g, '<code>$1</code>');
}

export function EmptyState() {
  const dispatch = useDispatch();
  const tip = useMemo(() => {
    const day = Math.floor(Date.now() / 86_400_000);
    return content.tips[day % content.tips.length] ?? '';
  }, []);
  const known = new Set(content.services.map((s) => s.id));
  return (
    <div className="empty">
      <div className="welcome">
        <p>
          <b>Welcome.</b> Pick a service above (or type a port in Search and press Enter), fill in the target, and the
          commands appear here, ready to copy.
        </p>
        <p>
          Try:{' '}
          {EXAMPLES.filter((e) => e.actions.every((a) => a.type !== 'setServices' || a.ids.every((id) => known.has(id)))).map((e) => (
            <BevelButton key={e.label} onClick={() => e.actions.forEach(dispatch)}>
              {e.label}
            </BevelButton>
          ))}
        </p>
      </div>
      {tip && (
        <div className="tip">
          <div className="tip-h">Tip of the day</div>
          <Html inline html={tipHtml(tip)} />
        </div>
      )}
    </div>
  );
}
