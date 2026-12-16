---
title: Guide
seo_title: "Service Enumeration Methodology Guide for OSCP and CPTS"
description: "How to enumerate services in a pentest: the enumeration loop, banner grabbing, TLS ports, DNS and /etc/hosts, building users.txt, credential reuse."
intro: How to use the tool, and the ideas that hold for every service.
toc: true
---

## How to use the tool

1. **Pick a service.** Click a service button (one at a time: another click switches to that service), or type a port or a name in *Search* and press Enter (`445`, `smb`, `samba`, `993`). Category buttons only narrow the list; they don't select anything.
2. **Say what you want to do** (optional). The *What* buttons (Scan, Banner, Anonymous, Login …) filter the steps. Steps that don't match are collapsed into one line, never removed. Buttons the selected service has no steps for are greyed out, and so are tools that no visible step uses.
3. **Fill in the target.** IP or hostname, the auth mode (Anonymous, User + password, NT hash) and whatever you have: a user or a user list, a password or a password list, a domain. Empty fields stay visible as yellow `<placeholders>`, so the output still reads as a cheat sheet.
4. **Pick a tool** (optional). Under *Tools*, one tool at a time can be your preference: every step that offers it opens on that tool's tab. The tool marked `*` is the recommendation for what you have selected: it covers the most visible steps for this service, filter and auth mode. With a range as the target (`10.10.10.0/24`), only commands that take a range count.
5. **Copy.** Every command, step and service has its own `[copy]`; *copy all* takes everything visible, with a comment header per step. Interactive session lines (`smb: \>`, `ftp>`, IMAP) come out as comments in *copy all*, so pasting into a shell never runs them on your own machine.

Keyboard: `/` jumps to Search, `Esc` clears it, `g` goes to the output, `e` back to the controls.

The selection, filters and tool tabs are kept in the address bar after `#`, so you can bookmark a setup. Your target and user only go there if you ask; passwords and hashes never do.

## The enumeration loop

Enumeration is a loop, not a list:

1. An open port tells you which service to look at.
2. The service's tools give you **findings**: versions, usernames, hostnames, files, sometimes credentials.
3. Every finding feeds the next round. A username from RPC goes into `users.txt` for spraying; a hostname from a certificate goes into `/etc/hosts`; a password from a file on a share gets tried on every other service.

When you are stuck, you have usually not fed a finding back in. Go through your notes: every user, every password, every hostname, every version, against every service.

## Banner grabbing by hand

Scanners guess. The service's own greeting tells you what it is:

```
nc -nv 10.10.10.5 21        # 220 (vsFTPd 3.0.3)
nc -nv 10.10.10.5 25        # 220 mail.example.lab ESMTP Postfix
telnet 10.10.10.5 110       # +OK Dovecot ready.
```

A banner gives you the **product**, often the **version**, and sometimes a **hostname**. Put product and version into `searchsploit` straight away:

```
searchsploit vsftpd 3.0
```

Versions in banners can be faked or trimmed, so treat a match as a lead, not a fact.

## Plaintext vs TLS ports

Some ports speak TLS from the first byte (993, 995, 465, 990, 636). `nc` connects to them and shows nothing, because the server waits for a TLS handshake. Use `openssl s_client` instead:

```
openssl s_client -connect 10.10.10.5:993 -quiet
```

Other ports start in plaintext and upgrade on request (**STARTTLS**: 25, 110, 143, 21, 389). `nc` shows their banner; to talk TLS to them, let openssl do the upgrade:

```
openssl s_client -connect 10.10.10.5:143 -starttls imap -quiet
```

`-quiet` hides the certificate dump; leave it off once to read the certificate, which often names internal hosts and an administrator's email address.

## Names, DNS and /etc/hosts

Many services behave differently, or only work, when you use their name: web virtual hosts, Kerberos, TLS checks, SMTP. Every name you find (certificates, banners, SMB's `domain:` and `name:`, DNS) goes into `/etc/hosts`:

```
echo '10.10.10.5  mail.example.lab example.lab' | sudo tee -a /etc/hosts
```

`dig` and `host` ask a DNS server directly and ignore `/etc/hosts`. `ping`, `curl`, browsers and most tools do use it.

## Building users.txt

Usernames are half of every login. Collect them everywhere:

- **SMB / RPC**: `enumdomusers`, RID cycling (`lookupsid`, `nxc --rid-brute`).
- **SMTP**: `VRFY`, `EXPN` and `RCPT TO` answer differently for real and unknown users.
- **SNMP**: `sysContact` and process lists.
- **Certificates**: the `emailAddress` and the address format (`alice@example.lab`).
- **Files**: document metadata, file owners in FTP listings, notes on shares.
- **Web**: staff pages, email addresses, author tags.

Keep one `users.txt` per engagement and keep adding to it. Switch the tool's *User* field to *list* to get the list flags (`-L`, `-u users.txt`).

## Credentials: try everything, carefully

People reuse passwords, and services share account databases. Every credential you find is worth trying on every service you can reach: SMB, WinRM, RDP, SSH, FTP, mail, databases. In the tool, set *User + password* and open the SMB step *Where else do the credentials work?*.

Before you spray, **read the password policy** (SMB step *Read the password policy*). With a lockout threshold of 5 and a 30-minute window, stay at three or four guesses per account per window, and spray one password across all users rather than many passwords against one.

## On the target: internal services and config review

Once you have a shell, look again. Services that listen only on `127.0.0.1` (databases, admin panels, Redis) never showed up in your scan:

```
ss -tlnp        # Linux
netstat -ano    # Windows
```

Each service in the tool has an *On a compromised host* block: the config file, the command to read it, and the settings that matter (anonymous access, writable shares, passwords in logs). Tick *Config review* under *What* to open those blocks.

## Exam notes: OSCP and CPTS

- **OSCP**: Metasploit (modules, auxiliary scanners and Meterpreter) is allowed on one machine only, and automated exploitation tools are not allowed at all. Turn on **OSCP-safe** to hide Metasploit modules and actively exploiting scripts; each hidden item says why.
- **CPTS**: Metasploit is allowed. The exam rewards thorough enumeration and a complete report, so the *Report it* blocks are worth reading.
- Rules change. Always read the current exam guide yourself.
- Download the offline version (coming soon) for exam VMs without internet.
