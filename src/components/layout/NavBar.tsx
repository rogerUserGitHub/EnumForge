const LINKS = [
  ['Tool', '/'],
  ['Services', '/services/'],
  ['Guide', '/guide/'],
  ['Ports', '/ports/'],
  ['FAQ', '/faq/'],
  ['About', '/about/'],
] as const;

export function NavBar({ current = '/' }: { current?: string }) {
  return (
    <nav className="navbar" aria-label="Main">
      <span className="nav-rule" aria-hidden="true">
        ═══
      </span>
      {LINKS.map(([label, href], i) => (
        <span key={href}>
          {i > 0 && (
            <span className="nav-sep" aria-hidden="true">
              {' | '}
            </span>
          )}
          <a href={href} aria-current={href === current ? 'page' : undefined}>
            {label}
          </a>
        </span>
      ))}
      <span className="nav-fill" aria-hidden="true" />
    </nav>
  );
}
