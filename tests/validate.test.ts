import { describe, expect, it } from 'vitest';
import { isCIDR, isHostname, isIPv4, isIPv6, isNtHash, isPort, targetKind } from '../src/lib/validate';

describe('validation', () => {
  it('IPv4', () => {
    for (const ok of ['10.10.10.5', '0.0.0.0', '255.255.255.255']) expect(isIPv4(ok)).toBe(true);
    for (const bad of ['256.1.1.1', '10.10.10', '10.10.10.5.1', '01.2.3.4', 'a.b.c.d', '']) expect(isIPv4(bad)).toBe(false);
  });

  it('IPv6', () => {
    for (const ok of ['::1', 'fe80::1', '2001:db8::', '2001:0db8:0000:0000:0000:ff00:0042:8329', '::ffff:10.0.0.1', '::']) {
      expect(isIPv6(ok), ok).toBe(true);
    }
    for (const bad of ['1::2::3', '12345::', 'fe80:1', ':::', 'g::1', '1:2:3:4:5:6:7:8:9']) expect(isIPv6(bad), bad).toBe(false);
  });

  it('CIDR', () => {
    expect(isCIDR('10.0.0.0/24')).toBe(true);
    expect(isCIDR('2001:db8::/32')).toBe(true);
    expect(isCIDR('10.0.0.0/33')).toBe(false);
    expect(isCIDR('host/24')).toBe(false);
  });

  it('hostname', () => {
    for (const ok of ['dc01', 'mail.example.lab', 'a-b.example.lab', 'example.lab.']) expect(isHostname(ok), ok).toBe(true);
    for (const bad of ['-bad.lab', 'bad-.lab', 'a..b', 'has space', '10.10.10', "x';id", '']) expect(isHostname(bad), bad).toBe(false);
  });

  it('targetKind', () => {
    expect(targetKind('10.10.10.5')).toBe('ipv4');
    expect(targetKind('fe80::1')).toBe('ipv6');
    expect(targetKind('10.0.0.0/24')).toBe('cidr');
    expect(targetKind('dc01.example.lab')).toBe('hostname');
    expect(targetKind('$(id)')).toBeNull();
  });

  it('port 1–65535', () => {
    expect(isPort('1')).toBe(true);
    expect(isPort(65535)).toBe(true);
    expect(isPort('0')).toBe(false);
    expect(isPort('65536')).toBe(false);
    expect(isPort('44a')).toBe(false);
    expect(isPort('')).toBe(false);
  });

  it('NT hash: 32 hex characters', () => {
    expect(isNtHash('aad3b435b51404eeaad3b435b51404ee')).toBe(true);
    expect(isNtHash('AAD3B435B51404EEAAD3B435B51404EE')).toBe(true);
    expect(isNtHash('aad3b435b51404eeaad3b435b51404e')).toBe(false);
    expect(isNtHash('zad3b435b51404eeaad3b435b51404ee')).toBe(false);
  });
});
