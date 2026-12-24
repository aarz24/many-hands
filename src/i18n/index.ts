import { getLocales } from 'expo-localization';
import ar from './ar.json';
import en from './en.json';
import es from './es.json';
import fr from './fr.json';
import hi from './hi.json';
import id from './id.json';
import languages from './languages.json';
import pt from './pt.json';
import tl from './tl.json';
import tr from './tr.json';

export type Key = keyof typeof en;

// `satisfies` makes a missing translation a type error.
const strings = { en, es, pt, fr, ar, hi, id, tl, tr } satisfies Record<string, Record<Key, string>>;

export type Lang = keyof typeof strings;
type Language = { code: Lang; name: string; app: string; speech: string; rtl?: boolean };

export const LANGUAGES = languages as Language[];
export const language = (code: string) => LANGUAGES.find((entry) => entry.code === code) ?? LANGUAGES[0]!;
export const isRtl = (code: string) => Boolean(language(code).rtl);

type Vars = Record<string, string | number>;

export const translate = (lang: Lang, key: Key, vars?: Vars) => fill(strings[lang][key], vars, lang);

/** Put values into a sentence: "Join {group}" and { group: 'Olmo 14' }. */
export function fill(sentence: string, vars: Vars = {}, lang: Lang) {
  return sentence.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = vars[name] ?? '';
    // Names can be in another script. Isolate them so they can't scramble the
    // word order of a right-to-left sentence, or the other way round.
    return typeof value === 'number' ? value.toLocaleString(lang) : `\u2068${value}\u2069`;
  });
}

/** The first language set on this device that we speak. */
export function deviceLanguage(): Lang {
  const alias: Record<string, string> = { fil: 'tl', in: 'id' };
  for (const { languageCode } of getLocales()) {
    const code = alias[languageCode ?? ''] ?? languageCode;
    const match = LANGUAGES.find((entry) => entry.code === code);
    if (match) return match.code;
  }
  return 'en';
}
