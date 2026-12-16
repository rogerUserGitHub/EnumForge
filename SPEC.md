# EnumForge — Service Enumeration Command Builder

> Spec v1.4 (name: EnumForge; React, GA4 with consent banner), written to be handed to Claude Code (CLI) to build the project.
> Source content: the "03a — Enumeration" note (Web, DNS, FTP/TFTP, SMB/RPC, NFS, Rsync, SSH, R-services, RDP, WinRM, WMI, SMTP, POP3/IMAP, SNMP, IPMI, LDAP, MySQL, MSSQL, Oracle, Redis/MongoDB, internal services).

---

## 1. Purpose

**The enumeration cheat sheet, made dynamic, on one page.** At the top are filter buttons and input boxes. Below them appear the ready-to-paste commands for whatever you picked, with the note's explanations around them. It is a static site in the spirit of GTFOBins: plain, fast, text-first.

The focus is **per-service work once you know a port is open**: banner grabbing, anonymous/null access, logging in, listing and downloading, user enumeration and config review.

The user:

1. clicks one or more **service / port buttons** (or searches), and optionally **what they want to do** (banner, anonymous, login …),
2. fills in **target IP, port, optional user / user list, password / password list / hash, domain**,
3. sees, **directly below**, the explanation and ready-to-copy commands, grouped per service in ordered steps,
4. can switch **between tools** that do the same job (`nxc` / `smbclient` / `smbmap`, `hydra` / `nxc`, `dig` / `host` / `nslookup` …).

Separate small pages: Guide, FAQ, Ports quick reference, About.

**Audience:** OSCP / CPTS students and pentesters on authorized engagements.

### Goals
- Get from "port 445 is open" to "commands in the terminal" in under 10 seconds, without leaving the page.
- Every command shown is filled in with the user's values and quoted safely.
- The explanations from the note sit next to the commands, so it still reads as a cheat sheet.
- The content lives in data files, so adding a service or tool means one YAML file, not code.
- A recognisable, original retro look (late 90s / early 2000s security-portal feel). It must not look like a default template.
- Free hosting on Netlify, no backend, everything client-side.
- Usage statistics with **Google Analytics 4**, loaded **only after consent** through a retro cookie banner (section 8). What users type into the tool is never sent to analytics.

### Non-goals (v1)
- It runs nothing against targets: it only generates text.
- No accounts and no server-side storage.
- No exploit code, only the enumeration and access commands from the notes.
- No host discovery, no full-port-scan workflow and no Nmap-output import. Each service does keep a short service-specific scan step (`nmap -sV -sC -p 445 --script …`), tagged `scan` so it can be filtered out with the "What" buttons (5.2).
- No separate page per service: the whole tool is one page.

---

## 2. Stack & Hosting

| Item | Choice | Why |
|---|---|---|
| Build tool | **Vite** + **TypeScript** (strict) | One interactive page plus a few static text pages; simple multi-page Vite build |
| UI | **React 19** (function components + hooks), `@vitejs/plugin-react` | Lots of live, state-driven UI (toggles, tabs, live re-render): React keeps it manageable |
| State | One `AppState` with `useReducer` + a React context (no Redux/Zustand needed). Derived output via `useMemo` over the pure functions in `lib/` | Pure logic stays framework-free and unit-testable |
| Analytics | **GA4** via `gtag.js`, injected **only after consent**; small own `analytics.ts` wrapper. Measurement ID from env `VITE_GA_ID` (Netlify env var), so dev and the offline build have none | Consent-first; one place that decides what may be sent |
| Content | **One YAML per service** in `content/services/`, validated with **zod** at build time and bundled as JSON | GTFOBins-style "one file per entry". Bad data fails the build |
| Explanations | Markdown inside the YAML, converted to HTML **at build time** (`marked` + sanitizer, run in a Vite plugin / prebuild script) | No Markdown parser shipped to the browser |
| Command templates | **Mustache-style** placeholders, own ~100-line renderer | Logic-less, readable in YAML, easy to test |
| Guide / FAQ / About / Ports | Markdown files → static HTML pages at build time | Plain text pages, work without JS |
| Styling | Hand-written CSS, no framework | The look is the product (section 9) |
| Tests | Vitest + React Testing Library + schema validation + `shellcheck` in CI; Playwright for the consent flow | — |
| Hosting | **Netlify free tier**, `dist/` | Static |

### `netlify.toml`
```toml
[build]
  command = "npm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "20"

[[headers]]
  for = "/*"
  [headers.values]
    Content-Security-Policy = "default-src 'self'; script-src 'self' https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.google-analytics.com https://*.googletagmanager.com; font-src 'self'; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
    Referrer-Policy = "strict-origin-when-cross-origin"
    X-Content-Type-Options = "nosniff"
    Permissions-Policy = "camera=(), microphone=(), geolocation=()"
```

- The CSP allows **only Google's analytics hosts** besides the site itself. There are no other CDNs, no outside web fonts and no other third parties.
- `gtag` is set up from our own bundled `analytics.ts` (no inline script), so `script-src` needs no `'unsafe-inline'`.
- Check the GA hosts against Google's current CSP guidance when building, because Google adds regional hosts now and then.

**Name & domain:** the product is called **EnumForge**, tagline *"Pick a port. Get the commands."* The repo name is `enumforge`. A suggested domain is `enumforge.dirkx.dev`, a free Netlify custom subdomain. It pairs with **RuleForge** (the hashcat rule builder) as a family of tools on `dirkx.dev`, and the About page can link the two.

**Offline build:** a **single-file offline version** (`vite-plugin-singlefile`) as `enumforge.html`, downloadable from the footer, for exam VMs without internet. It is built **without** `VITE_GA_ID`, so it has no analytics and no cookie banner at all.

---

## 3. Site Map

| Route | Page |
|---|---|
| `/` | **The tool**: header, filters + inputs on top, generated output below (section 4–5) |
| `/guide/` | How to use the tool, and the cross-service concepts: the enumeration loop, grabbing banners by hand, `/etc/hosts`, `openssl s_client` vs `nc`, building `users.txt`, credential reuse |
| `/ports/` | Quick reference: port → service → first step (the table from the note). Each row links to `/#smb` etc. |
| `/faq/` | FAQ |
| `/about/` | What it is, sources (HackTricks, Nmap book), how to contribute, legal note |
| `/privacy/` | Privacy & cookie policy: what GA collects, which cookies (`_ga`, `_ga_<ID>`), how long they're kept, what is never sent (inputs), how to change your choice. Linked from the banner and the footer |
| `/404` | Retro "404 — port closed" page |

**Deep links:** the tool's state lives in the URL **fragment**, e.g. `/#s=smb,ftp&auth=anon&what=banner,anon`. Links from Ports, Guide and FAQ open the tool with services pre-selected. The fragment never reaches the server, and it never holds passwords or hashes (section 8).

---

## 4. Page Layout (one page: controls on top, output below)

```
 _____                           _____
| ____| _ __   _   _  _ __ ___  |  ___|  ___   _ __   __ _   ___
|  _|  | '_ \ | | | || '_ ` _ \ | |_    / _ \ | '__| / _` | / _ \
| |___ | | | || |_| || | | | | ||  _|  | (_) || |   | (_| ||  __/
|_____||_| |_| \__,_||_| |_| |_||_|     \___/ |_|    \__, | \___|
                                                     |___/
 Pick a port. Get the commands.
═══ TOOL | GUIDE | PORTS | FAQ | ABOUT ════════════════════════ [paper|terminal]

┌─ 1. SERVICE ────────────────────────────────────────────────────────────────┐
│ Search [ 445, smb, winrm, idrac …      ]_          Category: [All] [File]   │
│                                       [Remote] [Mail] [DB] [Network] [Dir]  │
│ [FTP 21] [SSH 22] [SMTP 25] [DNS 53] [TFTP 69u] [HTTP 80] [POP3 110]         │
│ [RPC 111] [WMI 135] [SMB 445] [IMAP 143] [SNMP 161u] [LDAP 389] [IPMI 623u]  │
│ [R-svc 512] [Rsync 873] [MSSQL 1433] [Oracle 1521] [NFS 2049] [MySQL 3306]   │
│ [RDP 3389] [WinRM 5985] [Redis 6379] [Mongo 27017] [Internal]                │
│ Selected: SMB, FTP  [clear]                                                 │
├─ 2. WHAT ───────────────────────────────────────────────────────────────────┤
│ [All] [Scan] [Banner] [Anonymous] [Login] [User enum] [Download] [Upload]    │
│ [Brute/spray] [Config review]                         [ ] OSCP-safe         │
├─ 3. TARGET ─────────────────────────────────────────────────────────────────┤
│ IP/host [10.10.10.5      ]  Port [445 ▾]  Domain [example.lab      ]          │
│ Auth (•) Anonymous ( ) User + password ( ) NT hash                           │
│ User [single▾][alice            ]   Pass [single▾][••••••••   ][show]          │
│ LHOST [10.10.14.4 ]  Wordlists [/usr/share/seclists ▾]  Out dir [loot/  ]    │
├─ 4. TOOLS & OUTPUT ─────────────────────────────────────────────────────────┤
│ Tools: [nxc] [smbclient] [smbmap] [rpcclient] [enum4linux-ng] [ftp] [wget]   │
│ [x] explanations  [x] comments in code  [x] expected output   [clear all]    │
└─────────────────────────────────────────────────────────────────────────────┘

 OUTPUT  2 services · 11 steps                  [copy all] [.sh] [notes .md] [print]
 Jump to: SMB (1 2 3 4 5 6) · FTP (1 2 3 4 5)
═══════════════════════════════════════════════════════════════════════════════
 ### SMB + RPC   445/tcp 139/tcp   [anon] [user-enum] [download] [upload] [rce]
 What it is ▾   Windows file sharing; Samba on Linux. A null session can …
 How it works ▸ (ports, SMBv1, signing)

 ── [1] Scan it ─────────────────────────────────────────── ATTACKER ── [copy]
   [ nmap ] [ nxc ]                                  ← tool tabs
   ┌──────────────────────────────────────────────────────────────────────┐
   │ sudo nmap -sV -sC -p 139,445 10.10.10.5                               │
   └──────────────────────────────────────────────────────────────────────┘
   ▸ expected output + how to read it
   → Samba version? searchsploit samba <version>
 ── [2] List the shares (null, then guest) ─────────────── ATTACKER ── [copy]
   …
 ▸ Reference: smb: \> commands · rpcclient $> queries
 ▸ On a compromised host: /etc/samba/smb.conf
 ▸ Report it
═══════════════════════════════════════════════════════════════════════════════
 ### FTP   21/tcp …
```

### 4.1 Control panel behaviour
- The control panel is **at the top of the page** and stays in normal flow. Once the user scrolls into the output, a **slim sticky bar** appears with the essentials: target IP, auth mode, selected services as chips, `[copy all]`, `[↑ edit]`. Editing the IP there updates all output live.
- **Nothing selected** (first visit): the output area shows a short welcome box ("pick a service above"), three example buttons ("SMB anonymous", "IMAP login", "SNMP"), and a "tip of the day".
- **Service buttons:**
  - Toggle buttons, and several can be selected. The output shows them in **port order**.
  - Labelled `NAME port`, with `u` for UDP (`SNMP 161u`).
  - The category buttons and the search field **narrow which service buttons are shown**; they don't select anything.
  - Typing a known port in search and pressing Enter selects that service. Search also matches aliases (`cifs`, `samba`, `ms-sql`, `idrac`, `ilo`, `evil-winrm` → WinRM).
- **"What" buttons:**
  - Filter the **steps** inside each selected service by their tags: `scan`, `banner`, `anon`, `login`, `user-enum`, `download`, `upload`, `brute`, `config`.
  - `All` is the default. Several can be on at once (OR).
  - Steps filtered out are collapsed into one line ("4 steps hidden by filter — show"), not removed.
- **Port field:**
  - With one service selected it is pre-filled with that service's default port, and a dropdown shows its other ports (SMB 445/139, mail 110/143/993/995).
  - With several services selected it shows "per service" and each service section gets its own small port field in its header.
  - Non-standard ports always work, because templates use `{{port}}`.
- **Tools row:** only shows tools that the selected services use. Clicking a tool makes it the **preferred tab** in every step that offers it. Hovering shows the tool's one-line description and install command.
- **Output toggles:**
  - `explanations`: compact mode when off; commands only, no "What it is", no `details`.
  - `comments in code`: strip `# …` lines for a clean paste.
  - `expected output`: show or hide the sample output blocks.
- Every change re-renders the output **instantly** (no "Generate" button). Debounce typing at 150 ms.

---

## 5. Output Area (core feature)

The output is the note's section for each selected service, made live: **explanation and commands together**.

### 5.1 Block order per service (same for every service)

| # | Block | Content (from the note) | Shown |
|---|---|---|---|
| 1 | **Service header** | Name, ports, tags, port field (if several services) | always |
| 2 | **What it is** | 2–5 sentences: what the service does and why you care as a tester | expanded; hidden in compact mode |
| 3 | **How it works** *(optional)* | The concept needed before the commands make sense, plus port/version tables (SMBv1/signing, FTP active vs passive, NFS UID trust, IMAP vs POP3, TLS vs STARTTLS) | collapsed by default |
| 4 | **Steps** | Each step: explanation → commands → expected output + how to read it → tables → warnings → next (5.2) | always |
| 5 | **Reference tables** | Interactive client commands, status codes, error messages (`smb: \>`, `rpcclient $>`, FTP codes, IMAP `OK/NO/BAD`) | collapsed |
| 6 | **Troubleshooting** *(optional)* | Symptom → cause → fix table | collapsed |
| 7 | **On a compromised host** | Config file, the command to read it, dangerous settings table | collapsed; expanded when "What = Config review" is on |
| 8 | **Report it** | Findings + remediation | collapsed |
| 9 | **See also** | Buttons that **add** a related service to the selection (e.g. NFS, Rsync, WinRM) + sources | always |

A "Jump to" line above the output lists every selected service and its step numbers.

### 5.2 Steps

A step has:
- a **title** and a 1–2 line **why** (always shown), plus optional longer **details** (Markdown, hidden in compact mode),
- **tags** used by the "What" filter (`scan`, `banner`, `anon`, `login`, `user-enum`, `download`, `upload`, `brute`, `config`),
- a **machine badge**: `ATTACKER` or `TARGET` (config review / internal services), like the note's `# ── ATTACKER MACHINE ──` headers,
- **tool tabs** when several tools do the job. The default tab follows the Tools row,
- one or more **command blocks**, each with its own copy button and an optional one-line note,
- optional **expected output** with a **"how to read it"** list under it: annotated sample output (`← relayable (report it)`) plus bullets explaining the important lines,
- optional **tables** (flags, status codes) rendered from the data,
- **warnings** as inline boxes:
  - `!! OSCP`: Metasploit counts toward the one-machine limit
  - `!! lockout`
  - `!! destructive`, e.g. IMAP `STORE`/`EXPUNGE`
  - `!! noisy`, e.g. `wget -m`
- **"next"** hints, which can be clickable: "found an email in the cert → [+ add SMTP]".

**Steps follow the auth mode:**

| Auth mode | Shows |
|---|---|
| Anonymous | Scan, banner, null/guest/anonymous steps, brute-force steps (with lockout warning) |
| User + password | Scan, banner, authenticated steps (connect, list, dump), "where else do they work" |
| NT hash | Same as user + password, using PtH variants (`-H`, `-hashes :<NT>`). Only offered when a selected service supports it (SMB, WinRM, WMI, MSSQL, RDP restricted-admin) |

Steps that don't apply are **collapsed, not removed** ("2 steps need credentials — show").

**Step progress:** each step has a checkbox, saved per target + service in `localStorage`, with a "reset progress" button.

### 5.3 Inputs

| Field | Notes |
|---|---|
| **Target** | IPv4, IPv6, hostname or CIDR (CIDR only where the step allows it, e.g. `nxc smb 10.0.0.0/24`). Validated; red sunken border when invalid |
| **Port** | See 4.1 |
| **Domain** | Optional. Used by DNS, SMTP RCPT, `-d` / `/d:` flags, impacket `DOMAIN/user` |
| **Auth mode** | Anonymous / User + password / NT hash |
| **User** | `single` → `{{user}}`, `list` → `{{userlist}}` (a file path such as `users.txt`). Tools pick the right flag automatically (`-l`/`-L`, `-u alice`/`-u users.txt`) |
| **Password** | `single` / `list` / empty. Masked input with a show toggle |
| **NT hash** | 32 hex characters, validated |
| **LHOST** | For steps that need your IP (swaks link, reverse-shell hints) |
| **Wordlist root** | `/usr/share/seclists` (Kali) or `/usr/share/wordlists/seclists` (Pwnbox). It feeds the `{{seclists}}` variable |
| **Out dir** | Optional, e.g. `loot/10.10.10.5`. Used for `-oA`, `-o` and downloads |

**Empty fields:** the placeholder stays visible as a highlighted token (`<target>`, `<user>`), so the output still reads as a cheat sheet before anything is filled in.

### 5.4 Tool choice

- **Tool tabs per step** plus the **Tools row** on top as the global preference.
- **Preferences** (a small "settings" link in the tools row opens an inline panel, saved in `localStorage`):
  - impacket naming: `impacket-wmiexec` (Kali) vs `wmiexec.py`
  - FreeRDP: `xfreerdp` vs `xfreerdp3`
  - Mongo: `mongosh` vs `mongo`
  - ODAT: `odat` vs `./odat.py`
  - preferred spray tool: `nxc` vs `hydra`
  - netexec name: `nxc` vs `netexec`
- **OSCP-safe toggle:** hides or greys out Metasploit modules, `odat all`, mass scanners, and actively exploiting NSE scripts (`ftp-vsftpd-backdoor`). Each hidden item shows a one-line reason.

### 5.5 Copy & export

- Copy buttons: per command, per step, per service, and **copy all** (everything visible, joined with `# ── SMB · [2] List the shares ──` comment headers).
- **Download `.sh`**: all visible non-interactive commands (Blob download). Interactive sessions (`ftp>`, `smb: \>`, `SQL>`, IMAP lines) are marked `interactive` and come out as comments, never as executable lines.
- **Notes `.md`**: the current output as Markdown, with target, date, commands and the done-checkboxes as `- [x]`, ready for Obsidian / CherryTree. Useful for the report.
- **Print**: a print stylesheet that hides the control panel and prints the output with the current values.

### 5.6 Shell safety

- Every user value is inserted through `shq()`, which single-quotes when needed: `P@ss'w0rd!` → `'P@ss'\''w0rd!'`. Plain values (IPs, simple names) stay unquoted for readability.
- Where the tool needs the value inside its own syntax, named filters handle it:
  - `{{pass|smbcreds}}` for `-U 'user%pass'`
  - `{{pass|mysqlglued}}` for `-p<pass>` with no space
  - `{{pass|imap}}` for an IMAP `LOGIN` with a quoted string
  - `{{folder|urlpath}}` for `%20` in curl IMAP URLs
- Interactive lines (`a1 LOGIN …`) are shown as-is, not shell-quoted.

---

## 6. Content Model (one YAML per service)

`content/services/smb.yaml`:

```yaml
id: smb
name: SMB + RPC
button: SMB                      # label on the service button
ports: [{ port: 445, proto: tcp, default: true }, { port: 139, proto: tcp }]
aliases: [cifs, samba, netbios, rpc]
category: file
os: [windows, linux]
tags: [anon, user-enum, download, upload, rce]
summary: >
  Windows file sharing (Samba on Linux). A null session can hand you shares,
  users and the password policy without credentials.
about: |                         # "What it is" (Markdown)
  SMB is Windows' file- and printer-sharing protocol. **Samba** is the Linux/Unix
  implementation, so you'll find SMB on both ...
how_it_works: |                  # "How it works" (Markdown, may contain tables)
  | Port | What runs there |
  |---|---|
  | **445/tcp** | SMB directly over TCP — the modern default |
  | **139/tcp** | SMB over NetBIOS |
  Versions that matter: **SMBv1** = EternalBlue target. **Signing not required** = relayable.
auth_modes: [anon, creds, hash]
steps:
  - id: list-shares
    title: List the shares (null, then guest)
    why: Anonymous first. Tools disagree, so confirm by hand.
    details: |
      Shares ending in `$` (`C$`, `ADMIN$`) are hidden admin shares. `IPC$` and
      `print$` are defaults and rarely hold files: custom shares are the interesting ones.
    tags: [anon, download]
    machine: attacker
    when: [anon]                 # auth modes this step applies to
    tools:
      - tool: smbclient
        commands:
          - cmd: "smbclient -N -L //{{target}}"
            note: "-N = no password (null session), -L = list"
      - tool: nxc
        commands:
          - cmd: "nxc smb {{target}} -u '' -p '' --shares"
            note: null session + your READ/WRITE per share
          - cmd: "nxc smb {{target}} -u 'guest' -p '' --shares"
            note: guest often works when null doesn't
      - tool: smbmap
        commands:
          - cmd: "smbmap -H {{target}}"
    output: |
      Sharename       Type      Comment
      notes           Disk      CheckIT             ← custom shares = interesting
    read_output:
      - "`READ,WRITE` in nxc = you can upload → foothold candidate"
      - "`IPC$` listed = RPC is reachable → step 4"
    warnings:
      - type: info
        text: smbmap said NO ACCESS while nxc said READ,WRITE. Never cross a share off based on one tool.
    next: [{ text: "Readable share → connect and download", step: smb#connect }]
  - id: creds-spray
    title: Where else do the credentials work?
    tags: [login, brute]
    when: [creds, hash]
    tools:
      - tool: nxc
        commands:
          - cmd: "nxc smb {{target}} {{> nxc_creds}} --shares"
reference:                       # block 5
  - title: "rpcclient $> queries"
    columns: [Query, Returns]
    rows:
      - ["enumdomusers", "Usernames + RIDs"]
troubleshooting:                 # block 6
  - symptom: "NT_STATUS_ACCESS_DENIED on null session"
    cause: "Null sessions disabled"
    fix: "Try guest (-u 'guest' -p ''), then credentials"
config_review:                   # block 7
  file: /etc/samba/smb.conf
  read: grep -v "#\|;" /etc/samba/smb.conf
  rows:
    - setting: "magic script = …"
      why: Samba executes a file with this name after upload → writable share = RCE
report:                          # block 8
  findings: [SMB signing not required, Null session allowed, Guest access, SMBv1 enabled]
  remediation: Require signing, disable SMBv1, disable null/guest sessions.
see_also: [nfs, rsync, winrm]
sources: [{ title: "HackTricks — Pentesting SMB", url: "https://book.hacktricks.wiki/" }]
```

**Credential partials**: so authors don't repeat the long user/pass blocks, the renderer provides partials per tool family. A partial is a reusable template snippet; `{{> name}}` inserts it:

| Partial | Single user / pass | List | Hash |
|---|---|---|---|
| `{{> nxc_creds}}` | `-u alice -p 'x'` | `-u users.txt -p pass.txt` | `-u alice -H <nt>` |
| `{{> hydra_creds}}` | `-l alice -p 'x'` | `-L users.txt -P pass.txt` | — |
| `{{> impacket_target}}` | `DOMAIN/alice:'x'@host` | — | `DOMAIN/alice@host -hashes :<nt>` |
| `{{> smbclient_creds}}` | `-U 'alice%x'` | — | `--pw-nt-hash -U alice%<nt>` |
| `{{> evilwinrm_creds}}` | `-u alice -p 'x'` | — | `-u alice -H <nt>` |

Sections (`{{#userlist}}…{{/userlist}}`, inverted `{{^userlist}}…{{/userlist}}`) are available for anything the partials don't cover.

**Variables:**

| Variable | Contents |
|---|---|
| `target`, `port`, `domain` | Target details |
| `user`, `userlist` | Single user or list file |
| `pass`, `passlist`, `hash` | Password, password list or NT hash |
| `lhost`, `seclists`, `outdir` | Your IP, wordlist root, output folder |
| `tool.impacket` | e.g. `impacket-` or the `.py` style |

The schema (zod) checks:
- required fields (`about`, steps with `why` and `tags`);
- every `{{var}}` is a known variable;
- every `next:` / `see_also` link exists;
- every tool has an entry in `content/tools.yaml` (name, description, install command, OSCP status, aliases).

**v1 service list** (from the note): web, dns, ftp, tftp, smb, nfs, rsync, ssh, r-services, rdp, winrm, wmi, smtp, pop3, imap, snmp, ipmi, ldap, mysql, mssql, oracle-tns, redis, mongodb, internal-services. POP3 and IMAP are separate buttons that share the "TLS / openssl s_client" explainer.

**Shared explainers** (`content/explainers/*.md`), embedded in any service's "How it works" with `{{explainer:tls}}`:
- `openssl s_client` vs `nc` (implicit TLS vs STARTTLS)
- the hosts file
- credential reuse
- the OSCP Metasploit rule

When two selected services embed the same explainer, it is shown once (in the first one) and the second links to it.

**Content hygiene:** the note quotes HTB Academy example outputs and names (`inlanefreight`, `cry0l1t3`). For the public site, swap them for neutral example data (`example.lab`, `10.10.10.5`, `alice`) and keep explanations in your own words. Placeholder defaults also use the neutral values.

---

## 7. (merged into section 4)

---

## 8. State, Sharing, Privacy

- **URL fragment** (shareable): selected services, "What" filter, auth mode, tool tabs, port overrides. **Never** the target, user, password, hash or lists, unless the user ticks "include target in link" (then target and user only; never passwords or hashes).
- **sessionStorage**: target, domain, user, LHOST, out dir (gone when the tab closes). A visible `[clear all]` button.
- **localStorage** (try/catch, opt-out toggle): tool preferences, theme, OSCP-safe toggle, output toggles and step checkboxes.
- **Password and hash fields**: `autocomplete="off"`, kept in memory only, never written to any storage.
- Footer line: "Commands are built in your browser. What you type is never sent anywhere."

### 8.1 Google Analytics (GA4)

**Loading rule:** no Google script, cookie or request **before** the user clicks "Accept". This is the strict approach: `gtag.js` is only injected after consent, rather than loading early with Consent Mode "denied".

**On accept:**
1. Store the choice (8.2).
2. Inject `https://www.googletagmanager.com/gtag/js?id=VITE_GA_ID`.
3. Run `gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })`.
4. Run `gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false, send_page_view: false })`.
5. Send our own `page_view` (below).

**On reject:** nothing loads. Withdrawing consent later:
- removes the `_ga*` cookies (delete on the site's domain and parent domain),
- sets `window['ga-disable-' + ID] = true`,
- stops all further events.

**What may be sent** (all through `analytics.ts`, which is the only file allowed to call `gtag`):

| Event | Parameters | Never contains |
|---|---|---|
| `page_view` | `page_location` = origin + path **without the `#` fragment**, `page_title` | the fragment (services/target link) |
| `service_select` | `service_id` (e.g. `smb`) | — |
| `filter_change` | `what` (e.g. `anon,login`), `auth_mode` (`anon`/`creds`/`hash`) | user, password, hash |
| `copy` | `scope` (`command`/`step`/`service`/`all`), `service_id`, `step_id`, `tool` | the command text |
| `export` | `type` (`sh`/`md`/`print`) | file contents |
| `theme_change`, `oscp_safe_toggle` | `value` | — |

**Hard rule:** target, port, domain, user, user list, password, password list, hash, LHOST, out dir and command text are **never** passed to `gtag`. `analytics.ts` only accepts a typed allowlist of event names and parameters (no free-form strings from inputs), and a unit test checks it.

GA4 doesn't log or store IP addresses (per Google's GA4 docs; verify at build time). Set **data retention** to 2 months in the GA property and turn off Google signals there too.

### 8.2 Cookie banner

- Shown on the **first visit** (and again after 12 months, or if the policy version changes) as a retro **Win98-style dialog** docked at the bottom of the page, not a full-screen wall. The tool stays usable behind it.

```
┌─ Cookies ──────────────────────────────────────────────── [?] ─┐
│ (i)  EnumForge would like to use Google Analytics cookies to   │
│      count visits and see which services people use.           │
│      Nothing you type into the tool is ever sent.              │
│      More: Privacy policy                                       │
│                                                                │
│                     [ Accept ]   [ Reject ]   [ Details… ]     │
└────────────────────────────────────────────────────────────────┘
```

- **Accept and Reject are equal**: same size, same style, side by side. No pre-ticked boxes, and no "by using this site you agree".
- **Details…** expands a list: "Necessary (always on): stores your cookie choice and tool settings locally — no cookies" and "Analytics: Google Analytics 4, cookies `_ga`, `_ga_<ID>`, up to 2 years — [ ] off by default", with a "Save" button.
- The choice is stored in `localStorage` as `{ analytics: true|false, version: 1, date }`. This is necessary storage; no cookie is set for it.
- A **"Cookie settings"** link in the footer reopens the dialog at any time, so consent can be withdrawn as easily as it was given.
- Keyboard and screen-reader friendly: `role="dialog"`, labelled, focus moves to the dialog on first show, `Esc` = close without choosing (counts as no consent; asked again on the next visit).
- If `VITE_GA_ID` is not set (dev, offline build), the banner and the "Cookie settings" link are not rendered at all.

**Legal note (not legal advice):** this setup follows common GDPR/ePrivacy practice (opt-in before analytics cookies, easy withdrawal, privacy page). Check what your country needs on top (for example, an imprint/Impressum page for sites run from Germany) before going live.

---

## 9. Design — "2001 security portal", original

Mood: the kind of site you found on a mailing-list link in 2002: a text-first reference, tables, monospace, a touch of Win98/early-web chrome. Its look is its **own**, not a GTFOBins clone and not a modern template.

### 9.1 Hard rules (don'ts)
- No Tailwind/shadcn look, rounded cards, soft shadows, gradients, glassmorphism or hero illustrations.
- No Inter, Roboto, system-ui as the main font, no emoji icons.
- No hamburger menu on desktop and no full-screen hero.

### 9.2 Look

| Element | Spec |
|---|---|
| Page | Max width **980 px**, centered, left-aligned text. Background `#efece3` (old paper/grey). Content area `#fbfaf5` with a **1 px solid `#7a7a7a`** border |
| Header | ASCII-art logo in `<pre>`. Below it a **navy bar** `#1c2b5a` with white uppercase links in Verdana 11 px separated by `|`, like a 2001 portal nav |
| Control panel | One boxed area with four numbered **fieldsets** (`1. SERVICE`, `2. WHAT`, `3. TARGET`, `4. TOOLS & OUTPUT`). Each `<legend>` is a navy label with white text, like old form groups. Fieldset background `#e9e6dc` |
| Fonts | Body: **Verdana / Tahoma, 13 px**. Code and inputs: **"Courier New", Courier, monospace, 13 px**. Headings: Georgia bold |
| Links | Classic: unvisited `#0000cc`, visited `#551a8b`, hover `#cc0000`. Always underlined |
| Headings | Service headings with a double rule (`═══`) above them. Step headings with a dotted 1 px underline and a bracket prefix: `[2] List the shares` |
| Buttons / toggles | **Beveled** (Win98-style): `border: 2px outset #d4d0c8`, background `#d4d0c8`, black Tahoma 11 px. Pressed/active = `inset`, background `#b8b4aa`, bold label. Focus = 1 px dotted black outline. Service buttons show the port in a lighter grey after the name |
| Inputs | Sunken: `border: 2px inset`, white background, monospace value. Invalid = red inset border + small red text under it |
| Code blocks | Background `#f3f1e7`, 1 px solid `#999`, a small header strip with the tool name on the left and `[copy]` as a text link on the right. Placeholders without a value: yellow highlight `#fff3a0` with dotted border |
| Machine badge | `ATTACKER` black on `#c8e6c9` · `TARGET` black on `#ffcdd2`. Square, monospace, 1 px border |
| Warnings | Boxed 1 px `#c00`, background `#fff0f0`, label `!! OSCP` in bold red monospace |
| Tables | `border-collapse`, 1 px `#999` borders, header row `#d4d0c8`, zebra rows `#f6f4ec` |
| Tags | Small monospace text in brackets: `[anon] [upload] [rce]`, colour-coded by kind (green = info, orange = access, red = RCE) |
| Collapsibles | Native `<details>` with a `▸ / ▾` marker in monospace, no animation |
| Sticky bar | Navy `#1c2b5a`, 28 px high, white monospace text, beveled grey buttons |
| "Updated" stamp | Top right: `Last updated: 2026-12-16`, from the git date at build time |

### 9.3 Themes
- **Paper** (default, described above).
- **Terminal** (dark): black background, `#33ff66` phosphor green text, amber `#ffb000` links, same layout and bevels in dark grey. Chosen with a toggle in the nav bar; it follows `prefers-color-scheme` on first visit.

### 9.4 Small retro touches (tasteful, not a joke site)
- **88×31 badges** in the footer, made by hand as small SVG/PNG (no third-party logos):
  - "INPUTS STAY LOCAL"
  - "PASTE-SAFE"
  - "OFFLINE OK"
  - "dirkx.dev"
- `<hr>` as a groove line (`border-style: groove`).
- A blinking text cursor `_` after the search field, with CSS animation turned off under `prefers-reduced-motion`.
- A "tip of the day" box in the empty output state, drawn from the Exam Tips.
- The 404 page: `nmap` style output `404/tcp closed http-page — try /ports/`.

### 9.5 Footer
```
───────────────────────────────────────────────────────────────────────────
 EnumForge · for authorized security testing only · Guide · FAQ · About · Privacy · Cookie settings
 Commands are built in your browser. What you type is never sent. [download offline version]
 made by dirkx.dev  [88x31 badges]                     Last updated: …
```
"dirkx.dev" links to `https://dirkx.dev` (`rel="noopener"`). It appears both as a text link and as a badge.

### 9.6 Responsive & accessibility
- Below 700 px: the fieldsets stack, service buttons wrap (or become a scrollable row), the nav bar wraps, and tables scroll horizontally.
- Contrast is at least WCAG AA in both themes (check the navy bar and the green terminal theme).
- All toggles are real `<button aria-pressed>`, tool tabs are a proper `tablist`, the output has `aria-live="polite"` for the "2 services · 11 steps" summary, and copy actions announce "Copied".
- Keyboard:
  - `/` focuses search
  - `Esc` clears search
  - `g` jumps to the output
  - `e` jumps back to the controls
  - `t` toggles the theme
- **Without JS:** the React tool needs JS. `index.html` contains a `<noscript>` note and a link to the static Ports page, which is plain HTML.

---

## 10. Guide & FAQ Content

### Guide (`/guide/`), one page with an anchor TOC
1. How to use the tool: pick services → set "What" → fill in the target → copy.
2. The loop: open port → service tool → findings (users, versions, files, creds) feed the next step.
3. Banner grabbing by hand: `nc`, `telnet`, `openssl s_client`, and what a banner tells you (software, version → `searchsploit`).
4. Plaintext vs TLS ports: `nc` vs `openssl s_client` (`-starttls`, `-quiet`).
5. Names, DNS and `/etc/hosts`.
6. Building `users.txt` (sources: SMTP, RPC, SNMP sysContact, certificates).
7. Credentials: try every credential on every service; check lockout first.
8. On the target: internal services and config review.
9. Exam notes: OSCP vs CPTS differences.

### FAQ (`/faq/`), starter set
- Does this site send my targets or passwords anywhere? (No. With your consent, Google Analytics counts visits and which services and buttons are used, never what you type. The offline version has no analytics at all.)
- Which cookies do you use? (Only Google Analytics `_ga` cookies, and only after you click Accept. Change it any time under "Cookie settings" in the footer.)
- Can I use it offline on my exam VM? (Yes, download the single-file version.)
- Is it allowed on the OSCP? (It's a reference, like your own notes; the OSCP-safe toggle hides Metasploit; always read the current exam guide.)
- Why are some steps collapsed? (auth mode, "What" filter, OSCP-safe)
- Why does `nc` show nothing on 993? (TLS port: use `openssl s_client`)
- Why does `dig` ignore my `/etc/hosts`?
- `impacket-xyz` or `xyz.py`? (Kali naming, set it in preferences)
- Why are my results different from the expected output? (Expected output is an example, versions differ)
- How do I add a service or tool? (One YAML file + PR, link to the contribution guide)
- Is this legal? (Only against systems you have written permission to test)

---

## 11. Project Structure

```
enumforge/
├─ index.html                    # the tool
├─ guide/index.html  ports/index.html  faq/index.html  about/index.html  privacy/index.html  404.html
├─ vite.config.ts                # multi-page build + content plugin
├─ netlify.toml
├─ package.json
├─ README.md
├─ CLAUDE.md                     # build/test commands + content conventions
├─ CONTRIBUTING.md               # how to add a service YAML
├─ content/
│  ├─ services/*.yaml
│  ├─ explainers/*.md
│  ├─ pages/guide.md faq.md about.md privacy.md
│  ├─ tools.yaml                 # tool registry: description, aliases, install, OSCP flag
│  └─ tips.yaml                  # tip-of-the-day / exam tips
├─ scripts/
│  └─ build-content.ts           # YAML → zod validate → Markdown→HTML → src/generated/content.json
├─ public/
│  ├─ badges/                    # 88x31 images
│  └─ favicon.ico
├─ src/
│  ├─ main.tsx                   # createRoot(<App/>)
│  ├─ App.tsx                    # AppStateProvider + layout
│  ├─ schema.ts                  # zod schemas (shared with the build script)
│  ├─ generated/content.json     # build output, git-ignored
│  ├─ lib/                       # pure TS, no React imports
│  │  ├─ render.ts               # mustache-style renderer + partials + filters
│  │  ├─ shell.ts                # shq() and value filters
│  │  ├─ validate.ts             # IP/CIDR/host/port/hash validation
│  │  ├─ filter.ts               # services/steps by search, category, "What", auth, OSCP-safe
│  │  ├─ state.ts                # AppState type, reducer, actions, fragment (de)serialise
│  │  ├─ storage.ts              # session/local storage (try/catch)
│  │  ├─ export.ts               # copy all, .sh, notes .md
│  │  ├─ consent.ts              # read/write consent choice, version, expiry
│  │  └─ analytics.ts            # the ONLY gtag caller: load-on-consent, typed event allowlist
│  ├─ hooks/
│  │  ├─ useAppState.ts          # context + dispatch
│  │  ├─ useRenderedOutput.ts    # useMemo(filter + render)
│  │  ├─ useCopy.ts              # clipboard + "Copied" announce + analytics copy event
│  │  └─ useConsent.ts
│  ├─ components/
│  │  ├─ layout/                 # Header, NavBar, Footer, Badges
│  │  ├─ controls/               # ControlPanel, ServicePicker, WhatFilter, TargetBox, ToolsRow, Toggles
│  │  ├─ output/                 # OutputArea, ServiceSection, Step, ToolTabs, CodeBlock, ReadOutput,
│  │  │                          # Warning, Table, Collapsible, ConfigReview, ReportIt, SeeAlso, EmptyState
│  │  ├─ StickyBar.tsx
│  │  ├─ CookieBanner.tsx        # Win98-style dialog (8.2)
│  │  └─ ui/                     # Bevel button, Toggle, Fieldset, Input — the retro primitives
│  └─ styles/
│     ├─ base.css  paper.css  terminal.css  print.css
└─ tests/
   ├─ render.test.ts
   ├─ shell.test.ts
   ├─ filter.test.ts
   ├─ state.test.ts
   ├─ analytics.test.ts          # allowlist, no inputs in params, nothing before consent
   ├─ content.test.ts            # every command × every auth mode; every service has about + steps
   ├─ components/*.test.tsx      # React Testing Library
   └─ e2e/consent.spec.ts        # Playwright: no Google requests/cookies before Accept or after Reject
```

Data flow: **controls dispatch actions → reducer updates `AppState` → `useMemo` runs the pure functions (`filter`, `render`) → output components draw**. All logic in `lib/` is pure TypeScript without React and unit-tested. Components only read state and dispatch. Explanation HTML comes pre-sanitized from the build step and is the only place `dangerouslySetInnerHTML` is used (one `<Html>` component).

---

## 12. Test Plan (must-pass)

| Area | Cases |
|---|---|
| `shq()` | `it's`, `$(id)`, backticks, `!`, spaces, empty → inert / correct quoting; a plain IP stays unquoted |
| Filters | `smbcreds` `user%pa'ss`, `mysqlglued` with no space, `urlpath` spaces → `%20` |
| Renderer | sections `{{#x}}` / inverted `{{^x}}`, partials, unknown variable = build error, missing value → `<var>` placeholder |
| Content | every command of every service renders in **anon, creds, creds+lists, hash** with no leftover `{{`; every `next` / `see_also` link resolves; every tool is in `tools.yaml`; every service has `about`; every step has `why` and at least one tag |
| Explanations | Markdown in `about` / `details` / tables renders without raw `**` or `|` left over; compact mode hides `about` and `details` and nothing else |
| Filtering | search by port, name and alias; category narrows buttons without changing the selection; "What" collapses steps; auth mode collapses steps; OSCP-safe hides Metasploit items |
| Multi-select | 2+ services render in port order; a shared explainer shows once; per-service port override only affects its own section |
| shellcheck (CI) | all rendered non-interactive commands, with sample values, pass `shellcheck -s bash` (allowlist for known false positives) |
| Validation | IPv4/IPv6/CIDR/hostname/port 1–65535/NT hash |
| Privacy | the fragment never contains pass/hash; nothing is written to storage for password/hash fields; no `fetch`/XHR in our own code (grep test) |
| Analytics | `analytics.ts` rejects unknown events/params; no input value (target, user, pass, hash, domain, lhost, command text) ever reaches `gtag` (spy test with sample inputs); `page_location` has no `#fragment`; without `VITE_GA_ID` no banner and no `gtag` code path |
| Consent (Playwright) | first visit: banner shown, **zero** requests to Google hosts and no `_ga*` cookies; Reject → still zero; Accept → `gtag/js` loads and `page_view` is sent; withdraw in "Cookie settings" → `_ga*` cookies deleted, no further hits; Accept and Reject buttons have the same size |
| A11y (optional) | axe check on the tool page in both themes |

---

## 13. Milestones (suggested order for Claude Code)

1. **Scaffold**: Vite + React + TS + Vitest + React Testing Library, `netlify.toml`, `CLAUDE.md`, page shell with header, nav and footer (dirkx.dev), retro UI primitives (bevel button, toggle, fieldset, input), paper theme CSS. Deploy to Netlify.
2. **Engine**: `shell.ts`, `render.ts` (sections, partials, filters), `validate.ts`, `filter.ts`, `state.ts` + tests.
3. **Content pipeline** (`build-content.ts`, zod schema) + 3 pilot services (**SMB, FTP, IMAP**), chosen because they cover multiple tools, auth modes, interactive sessions and long explanations.
4. **The tool page**: control panel (4 fieldsets) and output area with all blocks from 5.1, live re-render, copy buttons, empty state.
5. **Remaining services** from the note, in batches (remote access → mail → databases → network/UDP → misc). Port each service's explanations, tables, troubleshooting and config sections, not just the commands.
6. **Guide, Ports, FAQ, About, Privacy, 404**.
7. **Consent + analytics**: `consent.ts`, `analytics.ts`, `CookieBanner`, "Cookie settings" link, `VITE_GA_ID` in Netlify, Playwright consent test. GA property settings: retention 2 months, Google signals off.
8. **Extras**: sticky bar, compact mode, `.sh` and notes export, step checkboxes, fragment sharing, preferences, OSCP-safe, terminal theme, print CSS.
9. **Polish**: badges, a11y pass, mobile, offline single-file build (no GA), CONTRIBUTING.md.

---

## 14. Ideas for v2
- **Findings scratchpad**: a small panel where found users, creds and hostnames are collected and offered in the input fields (a found user appears in the User dropdown).
- A **credential matrix**: one credential × every selected service → one block of `nxc` commands ("spray it everywhere").
- AD service set (Kerberos 88, kerbrute, AS-REP / Kerberoast).
- Web enumeration deep-dive (vhost fuzzing, ffuf builder).
- PWA (installable, offline cache).
- Link to the RuleForge (hashcat) app for "crack this hash" steps (IPMI `7300`, Oracle `3100`/`112`, MySQL hashes).

---

## 15. Kickoff prompt for Claude Code

> Read `SPEC.md`. Build milestone by milestone (section 13). Start with milestones 1–4: scaffold Vite + React + TypeScript + Vitest + React Testing Library, add `netlify.toml` from section 2, keep all logic in `src/lib/` as pure TypeScript without React, build the page shell and paper theme following section 9 exactly (no default/template styling), implement `src/lib/shell.ts`, `render.ts`, `validate.ts`, `filter.ts` and `state.ts` with the tests from section 12, build the content pipeline with the zod schema from section 6, and write the SMB, FTP and IMAP service YAMLs from the enumeration note, including all explanations, tables, output-reading notes, troubleshooting and config sections (use neutral example data). Then build the single tool page: the control panel on top (section 4) and the live output below it (section 5). Stop when selecting SMB with anonymous auth and a target IP shows correct, copyable output and the tests pass, and show me the result.
