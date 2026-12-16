// Input validation: targets, ports, NT hashes. Pure functions.

export function isIPv4(v: string): boolean {
  const parts = v.split('.');
  if (parts.length !== 4) return false;
  return parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255 && !(p.length > 1 && p.startsWith('0')));
}

export function isIPv6(v: string): boolean {
  if (!v.includes(':') || !/^[0-9A-Fa-f:.]+$/.test(v)) return false;
  // An embedded IPv4 tail (::ffff:10.0.0.1) counts as two groups.
  let s = v;
  const lastColon = s.lastIndexOf(':');
  const tail = s.slice(lastColon + 1);
  if (tail.includes('.')) {
    if (!isIPv4(tail)) return false;
    s = s.slice(0, lastColon + 1) + '0:0';
  }
  const valid = (g: string) => /^[0-9A-Fa-f]{1,4}$/.test(g);
  const halves = s.split('::');
  if (halves.length > 2) return false;
  if (halves.length === 2) {
    const [head = '', rest = ''] = halves;
    const h = head === '' ? [] : head.split(':');
    const r = rest === '' ? [] : rest.split(':');
    return h.every(valid) && r.every(valid) && h.length + r.length <= 7;
  }
  const groups = s.split(':');
  return groups.length === 8 && groups.every(valid);
}

export function isHostname(v: string): boolean {
  if (v.length === 0 || v.length > 253) return false;
  if (/^[\d.]+$/.test(v)) return false; // looks like a broken IPv4
  return v
    .replace(/\.$/, '')
    .split('.')
    .every((label) => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label) || /^[A-Za-z0-9_]$/.test(label));
}

export function isCIDR(v: string): boolean {
  const m = /^(.+)\/(\d{1,3})$/.exec(v);
  if (!m) return false;
  const [, addr = '', bits = ''] = m;
  const n = Number(bits);
  if (isIPv4(addr)) return n >= 0 && n <= 32;
  if (isIPv6(addr)) return n >= 0 && n <= 128;
  return false;
}

export type TargetKind = 'ipv4' | 'ipv6' | 'hostname' | 'cidr';

/** Classify a target, or return null when it is not a valid target. */
export function targetKind(v: string): TargetKind | null {
  const s = v.trim();
  if (isIPv4(s)) return 'ipv4';
  if (isIPv6(s)) return 'ipv6';
  if (isCIDR(s)) return 'cidr';
  if (isHostname(s)) return 'hostname';
  return null;
}

export function isPort(v: string | number): boolean {
  const s = String(v).trim();
  if (!/^\d{1,5}$/.test(s)) return false;
  const n = Number(s);
  return n >= 1 && n <= 65535;
}

export function isNtHash(v: string): boolean {
  return /^[0-9A-Fa-f]{32}$/.test(v.trim());
}
