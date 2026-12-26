import { EN_MESSAGES, type MessageCatalog, type MessageKey } from './messages';

export type TextDirection = 'ltr' | 'rtl';

const RTL_LANGUAGE_PREFIXES = ['ar', 'fa', 'he', 'iw', 'ur'] as const;

const CATALOGS: Record<string, Partial<MessageCatalog>> = {
  en: EN_MESSAGES,
};

/**
 * Normalizes a BCP-47 locale tag (e.g. `"en-US"` -> `"en"`) and returns its base language code.
 * Defaults safely to `"en"` on empty or invalid values.
 */
export function resolveLocaleCode(rawLocale: string | null | undefined): string {
  if (typeof rawLocale !== 'string') {
    return 'en';
  }
  const normalized = rawLocale.trim().toLowerCase().replace(/_/g, '-');
  if (normalized === '') {
    return 'en';
  }
  const base = normalized.split('-')[0];
  return base && /^[a-z]{2,3}$/.test(base) ? base : 'en';
}

/**
 * Returns layout direction (`'ltr'` or `'rtl'`) for a locale tag.
 * Used incrementally as additional locales are approved.
 */
export function getLocaleDirection(rawLocale: string | null | undefined): TextDirection {
  const base = resolveLocaleCode(rawLocale);
  return (RTL_LANGUAGE_PREFIXES as readonly string[]).includes(base) ? 'rtl' : 'ltr';
}

/**
 * Translates a typed message key with safe `{param}` interpolation.
 * Falls back cleanly to the English (`en`) baseline catalog when a locale or key is missing.
 */
export function t(
  key: MessageKey,
  params?: Readonly<Record<string, string | number>>,
  locale?: string | null
): string {
  const code = resolveLocaleCode(locale);
  const catalog = CATALOGS[code];
  const template = catalog?.[key] ?? EN_MESSAGES[key];

  if (!params) {
    return template;
  }

  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}
