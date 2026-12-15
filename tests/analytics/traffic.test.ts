import { afterEach, describe, expect, it } from 'vitest';
import { classifyTraffic, detectTraffic } from '../../src/analytics/traffic';

describe('classifyTraffic (030 D5)', () => {
  it.each([
    'pixel-parsnips.vercel.app',
    'PIXEL-PARSNIPS.vercel.app',
    'html-classic.itch.zone',
    'html.itch.zone',
    'itch.zone',
    'shmoula.itch.io',
    'itch.io',
    'v6p9d9t4.ssl.hwcdn.net',
  ])('counts %s as prod', hostname => {
    expect(classifyTraffic({ hostname, webdriver: false })).toBe('prod');
  });

  it.each([
    'localhost',
    '127.0.0.1',
    '192.168.1.20',
    '',
    // Vercel preview deployments: branch and per-commit URLs.
    'pixel-parsnips-git-feature-x-someone.vercel.app',
    'pixel-parsnips-abc123def-someone.vercel.app',
    // Look-alikes must not match the suffix rules.
    'notitch.io',
    'fakeitch.zone',
    'pixel-parsnips.vercel.app.evil.test',
    'ssl.hwcdn.net',
  ])('counts %s as dev', hostname => {
    expect(classifyTraffic({ hostname, webdriver: false })).toBe('dev');
  });

  it('counts an automated browser as automation even on the production host', () => {
    expect(classifyTraffic({ hostname: 'pixel-parsnips.vercel.app', webdriver: true })).toBe('automation');
    expect(classifyTraffic({ hostname: 'localhost', webdriver: true })).toBe('automation');
  });
});

describe('detectTraffic', () => {
  afterEach(() => {
    Object.defineProperty(window.navigator, 'webdriver', { value: false, configurable: true });
  });

  it('reads the jsdom page as dev (localhost)', () => {
    Object.defineProperty(window.navigator, 'webdriver', { value: false, configurable: true });
    expect(detectTraffic()).toBe('dev');
  });

  it('reads navigator.webdriver', () => {
    Object.defineProperty(window.navigator, 'webdriver', { value: true, configurable: true });
    expect(detectTraffic()).toBe('automation');
  });
});
