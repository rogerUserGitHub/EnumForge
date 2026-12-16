# openssl s_client vs nc: implicit TLS and STARTTLS

There are two ways a service can use TLS, and the way you connect depends on which one it is.

| | Implicit TLS | STARTTLS (explicit) |
|---|---|---|
| How | TLS from the very first byte | Starts plaintext, then the client asks to upgrade |
| Ports | 993 IMAPS, 995 POP3S, 465 SMTPS, 990 FTPS, 636 LDAPS | 143 IMAP, 110 POP3, 25/587 SMTP, 21 FTP, 389 LDAP |
| `nc` shows | Nothing, or garbage | The plaintext banner |
| Connect with | `openssl s_client -connect host:993` | `openssl s_client -connect host:143 -starttls imap` |

- `-quiet` hides the certificate dump and keeps the session clean for typing commands.
- `-crlf` sends CRLF line endings, which some servers insist on.
- The certificate itself is information: the subject and SANs often give you internal hostnames and email addresses.
- If `nc` connects but stays silent on a "mail" port, assume implicit TLS and switch to `openssl`.
