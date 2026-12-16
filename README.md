# EnumForge

*Pick a port. Get the commands.*

The enumeration cheat sheet, made dynamic: pick one or more services, fill in the target and credentials, and copy ready-to-paste, safely quoted commands with the explanations around them. Static site, everything runs in the browser. For authorized security testing only.

```sh
npm install
npm run dev     # http://localhost:5173
npm test
npm run build   # → dist/
```

Content lives in `content/` (one YAML per service). See `CLAUDE.md` for conventions and `SPEC.md` for the full specification.
