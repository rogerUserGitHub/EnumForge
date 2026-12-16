import { content } from '../../content';

export function Footer() {
  return (
    <footer className="footer">
      <hr />
      <p>
        <b>EnumForge</b> · for authorized security testing only · <a href="/guide/">Guide</a> · <a href="/faq/">FAQ</a> ·{' '}
        <a href="/about/">About</a> · <a href="/privacy/">Privacy</a>
      </p>
      <p className="footer-services">
        <b>Cheat sheets:</b>{' '}
        {content.services.map((s, i) => (
          <span key={s.id}>
            {i > 0 && ' · '}
            <a href={`/services/${s.id}/`}>{s.button}</a>
          </span>
        ))}
      </p>
      <p>Commands are built in your browser. What you type is never sent anywhere.</p>
      <p className="footer-last">
        <span>
          made by{' '}
          <a href="https://dirkx.dev" rel="noopener">
            dirkx.dev
          </a>
        </span>
        <span>Last updated: {content.builtAt}</span>
      </p>
    </footer>
  );
}
