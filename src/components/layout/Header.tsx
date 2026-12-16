import { content } from '../../content';
import logo from './logo.txt?raw';

export function Header() {
  return (
    <header className="masthead">
      <div className="stamp">Last updated: {content.builtAt}</div>
      <a href="/" className="logo-link" aria-label="EnumForge home">
        <pre className="logo" aria-hidden="true">
          {logo.replace(/\n$/, '')}
        </pre>
      </a>
      <h1 className="sr-only">EnumForge: service enumeration cheat sheet and command builder</h1>
      <p className="tagline">Pick a port. Get the commands.</p>
    </header>
  );
}
