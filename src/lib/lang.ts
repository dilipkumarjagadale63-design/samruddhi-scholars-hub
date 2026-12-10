import { useCallback, useSyncExternalStore } from "react";
import { EN } from "@/lib/i18n";

export type Lang = "mr" | "en";
const KEY = "samruddhi_lang";
let current: Lang | null = null;
const listeners = new Set<() => void>();

function read(): Lang {
  if (current) return current;
  try {
    current = window.localStorage.getItem(KEY) === "en" ? "en" : "mr";
  } catch {
    current = "mr";
  }
  return current;
}

export function setLang(lang: Lang) {
  current = lang;
  try {
    window.localStorage.setItem(KEY, lang);
  } catch {
    /* storage blocked */
  }
  document.documentElement.lang = lang;
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** The chosen app language. Marathi (written in English letters) until the visitor picks English. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, read, () => "mr");
}

export type Vars = Record<string, string | number>;
export type T = (text: string, vars?: Vars) => string;

/** Translates app text: the Marathi wording is the key, English comes from the dictionary. */
export function translate(lang: Lang, text: string, vars?: Vars) {
  let out = lang === "en" ? (EN[text] ?? text) : text;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
  return out;
}

export function useT(): T {
  const lang = useLang();
  return useCallback((text, vars) => translate(lang, text, vars), [lang]);
}

/** Non-hook translate for screens whose top component already calls useLang(). */
export function tr(text: string, vars?: Vars) {
  return translate(typeof window === "undefined" ? "mr" : read(), text, vars);
}
