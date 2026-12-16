---
title: Privacy & cookies
seo_title: "Privacy and Cookies"
intro: What this site stores, what it sends, and how to change your choice.
---

## What you type stays in your browser

EnumForge builds every command in your browser. The target, port, domain, usernames, passwords, hashes, paths and the generated commands are **never sent** to this site or to anyone else.

Some of it is remembered locally, so a page reload doesn't lose your work:

| What | Where | How long |
|---|---|---|
| Target, domain, user or user list, LHOST, output folder, auth mode | `sessionStorage` (this browser tab) | Until you close the tab |
| Tool preferences, output toggles, OSCP-safe, wordlist root | `localStorage` (this browser) | Until you clear it |
| Passwords, password lists, NT hashes | Nowhere: memory only | Until you reload or close the page |
| Selected services, filters, tool tabs | The page address after `#` | Only in your browser; the part after `#` is never sent to a server |

*clear all* in the tool wipes the typed values. Clearing your browser's site data removes everything.

## Analytics and cookies

**At the moment this site uses no analytics and sets no cookies.**

If Google Analytics 4 is added later, it will work like this:

- Nothing from Google is loaded, and no cookie is set, **before you click Accept** in the cookie dialog. If you click Reject, or close the dialog, nothing is loaded.
- It would count page visits and which services and buttons are used (for example "SMB selected", "copy clicked"). It never receives anything you type or any command text.
- Its cookies would be `_ga` and `_ga_<ID>`, kept for up to 2 years. Data would be kept by Google for 2 months, with Google signals and ad personalisation switched off.
- A *Cookie settings* link in the footer would let you withdraw your consent at any time; withdrawing deletes the cookies.
- The offline version never contains analytics.

## Hosting

The site is static and hosted on Netlify, which, like any web host, processes your IP address to deliver the pages and may keep short-lived server logs.

## Contact

Questions about this policy: via [dirkx.dev](https://dirkx.dev).
