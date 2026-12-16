# Names and the hosts file

Many services answer differently, or only, when you use their name instead of their IP: web virtual hosts, Kerberos, TLS certificate checks, SMTP. When you learn a name (from a certificate, a banner, DNS or an SMB domain), add it to `/etc/hosts`:

```
echo '10.10.10.5  mail.example.lab example.lab' | sudo tee -a /etc/hosts
```

`dig` and `host` ask a DNS server directly and ignore `/etc/hosts`; `ping`, `curl` and most tools use it.
