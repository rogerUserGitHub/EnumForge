# EnumForge

Service enumeration command builder. Static React site, no backend. The full spec is `SPEC.md`; build milestone by milestone (SPEC §13).

## Commands
- `npm run dev`: content build + Vite dev server (content/ is rebuilt on save)
- `npm test`: content build + Vitest (unit, content, components)
- `npm run typecheck`: `tsc -b`
- `npm run build`: content build + typecheck + `vite build` → `dist/`
- `npm run content`: YAML → `src/generated/content.json` + the static pages (git-ignored; fails on bad data)
- `npm run shellcheck`: every rendered command through `shellcheck -s bash` (needs shellcheck; runs in CI)

## Layout
- `content/services/<id>.yaml`: one file per service (schema: `src/schema.ts`). `content/tools.yaml`: tool registry. `content/explainers/*.md`: shared explainers, start with `# Title`. `content/tips.yaml`.
- `content/pages/*.md` (front matter: title, seo_title, intro, description, toc) and `content/ports.yaml` → `scripts/build-pages.ts` → `guide/`, `faq/`, `about/`, `privacy/`, `ports/`, `services/` (index + one cheat sheet per service, `scripts/service-pages.ts`) `index.html` and `404.html` at the root. All git-ignored; Vite finds them as inputs (`generatedPages()` in `vite.config.ts`). Static HTML: no executable scripts, only JSON-LD data blocks.
- SEO: `scripts/seo.ts` (head tags, JSON-LD, sitemap, robots; origin from `SITE_URL`, default `https://enum-forge.netlify.app` (the live site)). The build also writes `public/sitemap.xml`, `public/robots.txt` and `src/generated/home-seo.json` (the tool's head tags, put into `index.html` by a Vite plugin). Every service needs `seo: { title (30–65 chars), description (110–160) }`: name the service, the port and the main tools, the way people search ("SMB Enumeration (Port 139, 445): smbclient, nxc, enum4linux-ng").
- `scripts/build-content.ts`: zod validation, cross-checks (`src/lib/content-check.ts`), Markdown → sanitized HTML.
- `src/lib/`: pure TypeScript, **no React imports**. `render.ts` (templates), `shell.ts` (`shq`), `validate.ts`, `filter.ts`, `state.ts` (reducer + fragment), `output.ts` (output model), `export.ts` (copy text), `storage.ts`.
- `src/components/`: read state, dispatch actions, draw. `ui/Html.tsx` is the only `dangerouslySetInnerHTML`.

## Content conventions
- Templates (`cmd`, `note`): `{{var}}` (shell-quoted), `{{var|smbcreds|mysqlglued|imap|urlpath|basedn}}`, `{{#flag}}…{{/flag}}`, `{{^flag}}…{{/flag}}`, `{{> nxc_creds|hydra_creds|impacket_target|smbclient_creds|evilwinrm_creds}}`, `{{?hint}}` for values found later (`<share>`), `{{tool.nxc}}`, `{{tool.impacket.<script>}}`. `{{scheme}}` is `https` on 443/8443, else `http`.
- `ports: []` is allowed (internal-services): no port field, not on the Ports page.
- Flags: `anon`, `creds`, `hash` (auth mode), `userlist`, `passlist`, `nopass`, `defaultport`. Any variable works as a section (true when non-empty).
- `{{…}}` is not allowed in Markdown fields (why, details, read_output, warnings, next); write `<target>` there.
- Quote YAML strings that contain `: ` or start with `{`. Commands with `'` and `"` are easiest as `|-` blocks.
- Interactive session lines: `interactive: true` (+ `prompt:`); they are never quoted and never exported as executable.
- `oscp: <reason>` on a command, or `oscp: restricted` on a tool, hides it under OSCP-safe.
- Neutral example data only: `example.lab`, `10.10.10.5`, `alice`, `10.10.14.4`. No HTB Academy names or outputs.

## Rules
- Passwords, password lists and hashes never go to storage or the URL fragment (tests enforce this).
- No network calls from our code; `analytics.ts` (milestone 7) will be the only exception.
- Look and feel: SPEC §9. No rounded corners, shadows, gradients or system-ui fonts.
