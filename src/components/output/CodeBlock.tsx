import { Fragment } from 'react';
import { useCopy } from '../../hooks/useCopy';
import { commandText } from '../../lib/export';
import type { RCommand } from '../../lib/output';
import type { Segment } from '../../lib/render';
import { LinkButton } from '../ui/Bevel';

/** Split segments into lines so interactive prompts can be drawn per line. */
function lines(segs: Segment[]): Segment[][] {
  const out: Segment[][] = [[]];
  for (const s of segs) {
    const parts = s.v.split('\n');
    parts.forEach((p, i) => {
      if (i > 0) out.push([]);
      if (p) out[out.length - 1]!.push({ ...s, v: p });
    });
  }
  return out;
}

function Seg({ s }: { s: Segment }) {
  if (s.t === 'ph') return <span className="ph" title={`fill in ${s.name}`}>{s.v}</span>;
  if (s.t === 'val') return <span className="val">{s.v}</span>;
  return <>{s.v}</>;
}

export function CodeBlock({ cmd, tool, comments }: { cmd: RCommand; tool: string; comments: boolean }) {
  const { copy, copied } = useCopy();
  const ls = lines(cmd.segments).filter((l) => comments || !/^\s*#/.test(l.map((s) => s.v).join('')));
  return (
    <div className={`code${cmd.interactive ? ' interactive' : ''}`}>
      <div className="code-head">
        <span className="code-tool">{tool}</span>
        {cmd.interactive && <span className="code-int">interactive{cmd.prompt ? ` · ${cmd.prompt}` : ''}</span>}
        <LinkButton className="copy" onClick={() => copy(commandText(cmd, { comments }))} aria-label={`copy ${tool} command`}>
          {copied ? '[copied]' : '[copy]'}
        </LinkButton>
      </div>
      <pre>
        <code>
          {comments && cmd.note && <span className="cmt"># {cmd.note}{'\n'}</span>}
          {ls.map((l, i) => (
            <Fragment key={i}>
              {i > 0 && '\n'}
              {cmd.prompt && <span className="prompt" aria-hidden="true">{cmd.prompt} </span>}
              {l.map((s, j) => (
                <Seg key={j} s={s} />
              ))}
            </Fragment>
          ))}
        </code>
      </pre>
    </div>
  );
}
