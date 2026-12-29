import { EN, type LanguageCode } from './en';
import { AZ } from './az';
import { RU } from './ru';

export type { LanguageCode };

const DICTS: Record<LanguageCode, Record<string, string>> = {
  en: EN,
  az: AZ,
  ru: RU,
};

class LocalizationManager {
  private lang: LanguageCode = 'en';
  private listeners = new Set<() => void>();

  setLanguage(lang: LanguageCode): void {
    this.lang = lang;
    document.documentElement.lang = lang;
    for (const cb of this.listeners) cb();
  }

  getLanguage(): LanguageCode {
    return this.lang;
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  t(key: string, params?: Record<string, string | number>): string {
    const raw = DICTS[this.lang][key] ?? EN[key] ?? key;
    if (!params) return raw;
    let out = raw;
    for (const [k, v] of Object.entries(params)) {
      out = out.replaceAll(`{${k}}`, String(v));
    }
    return out;
  }
}

export const i18n = new LocalizationManager();
