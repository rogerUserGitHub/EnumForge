---
title: FAQ
seo_title: "EnumForge FAQ: Privacy, OSCP Rules, Offline Use"
description: "Answers about EnumForge: is it OSCP-safe, does it send your targets anywhere, can you use it offline, impacket-xyz vs xyz.py, and nc on port 993."
intro: Short answers to the questions people ask most.
toc: true
---

## Does this site send my targets or passwords anywhere?

No. The commands are built in your browser, and nothing you type is sent to a server. Your target and username are kept in the browser tab (sessionStorage) until you close it; passwords and hashes are kept only in memory and never written anywhere. If analytics is ever switched on, it only runs after you agree, counts visits and which buttons are used, and never sees what you type.

## Which cookies do you use?

None at the moment. If Google Analytics is added, its `_ga` cookies are only set after you click *Accept* in the cookie dialog, and you can change your choice at any time. See the [privacy policy](/privacy/).

## Can I use it offline on my exam VM?

A single-file offline version is planned: one HTML file you can copy to the VM and open in a browser, with no analytics. Until then, the site works fine once loaded, as it makes no network requests of its own.

## Is it allowed on the OSCP?

It is a reference, like your own notes, and it only produces text. The **OSCP-safe** toggle hides Metasploit modules and actively exploiting scripts. Exam rules change, so always read the current exam guide.

## Why are some steps collapsed?

Three reasons, each shown on its own line under the steps:

- **Auth mode**: login and "where else do the credentials work" steps need *User + password*; null-session steps only make sense with *Anonymous*.
- **The "What" filter**: steps without a matching tag.
- **OSCP-safe**: steps whose only tools are Metasploit.

Click `[show]` to open them anyway.

## Why does nc show nothing on port 993?

993 is IMAP over TLS: the server waits for a TLS handshake and says nothing until it gets one. Use `openssl s_client -connect <target>:993 -quiet`. The same goes for 995 (POP3S), 465 (SMTPS), 990 (FTPS) and 636 (LDAPS). See [plaintext vs TLS ports](/guide/#plaintext-vs-tls-ports).

## Why does dig ignore my /etc/hosts?

`dig`, `host` and `nslookup` ask a DNS server directly; they never read `/etc/hosts`. Most other tools do use it. To check an entry, use `getent hosts example.lab` or `ping`.

## impacket-xyz or xyz.py?

Kali installs Impacket's scripts as `impacket-wmiexec`, `impacket-lookupsid` and so on; a pip or git install gives `wmiexec.py`. The tool uses the Kali names; a setting to switch is coming.

## Why are my results different from the expected output?

The expected output is an example from one server version. Versions, settings and patches differ, so read it for its shape (which lines matter and what they mean), not as the exact text you will see.

## How do I add a service or tool?

Each service is one YAML file in `content/services/`, and each tool one entry in `content/tools.yaml`. The build checks every file: unknown template variables, broken links and missing tools fail it. See the [About page](/about/#contribute).

## Is this legal?

Only use these commands against systems you own or have written permission to test. Running them against anything else is illegal in most countries.
