---
title: About
seo_title: "About EnumForge: Free Enumeration Command Builder"
description: "EnumForge is a free, browser-only enumeration cheat sheet that fills itself in: pick a port, enter the target, copy the commands. Sources and how to help."
intro: What EnumForge is, where the content comes from, and how to help.
---

<img src="/img/enumforge-banner.jpg" width="1280" height="720" alt="EnumForge: Enumerate. Discover. Exploit. Know your target.">

## What it is

EnumForge is an enumeration cheat sheet that fills itself in. You pick a service you found open, type the target and whatever credentials you have, and get ready-to-paste commands for each step, with the explanation, the expected output and how to read it right next to them.

It is built for OSCP and CPTS students and for pentesters on authorized engagements. It runs entirely in your browser: there is no backend, no account, and nothing you type leaves your machine.

Every value you type is shell-quoted before it goes into a command, so a password like `P@ss'w0rd!` pastes correctly. Empty fields stay visible as `<placeholders>`, so the page still works as a reference before you fill anything in.

## Sources

The steps and explanations are written from the author's own enumeration notes and checked against:

- [HackTricks](https://book.hacktricks.wiki/): the pentesting pages per service
- [The Nmap documentation](https://nmap.org/book/): NSE scripts and version detection
- [The NetExec wiki](https://www.netexec.wiki/)
- The protocol RFCs and the manuals of the servers themselves (Samba, vsftpd, Dovecot)

Each service lists its own sources at the bottom of its section. Example output uses made-up data (`example.lab`, `10.10.10.5`, `alice`).

## Contribute

Each service is one YAML file in `content/services/`; each tool is one entry in `content/tools.yaml`. A service file holds the explanation, the steps (each with its tools and command templates), the expected output, reference tables, troubleshooting, the config review and the report notes.

Command templates use placeholders such as `{{target}}`, `{{port}}`, `{{user}}` and credential blocks such as `{{> nxc_creds}}`; the build validates every file and fails with a clear message when something is wrong.

## Family

EnumForge is part of a small set of tools on [dirkx.dev](https://dirkx.dev), next to **RuleForge**, a builder for hashcat rules.

## Legal

EnumForge only generates text; it runs nothing. Use the commands only against systems you own or have **written permission** to test. The author accepts no responsibility for misuse.
