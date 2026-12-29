/** Typed DOM lookups and static text localisation. No innerHTML anywhere. */
import { isStringKey, t } from './i18n.ts';

export class MissingElementError extends Error {
  constructor(id: string) {
    super(`Missing element #${id}`);
    this.name = 'MissingElementError';
  }
}

export function byId<T extends HTMLElement>(id: string, type: abstract new () => T, root: Document = document): T {
  const node = root.getElementById(id);
  if (!(node instanceof type)) throw new MissingElementError(id);
  return node;
}

/** Fill [data-i18n] text and [data-i18n-label] aria-labels. */
export function applyStaticText(root: ParentNode = document): void {
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const key = node.dataset['i18n'] ?? '';
    if (isStringKey(key)) node.textContent = t(key);
  }
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n-label]')) {
    const key = node.dataset['i18nLabel'] ?? '';
    if (isStringKey(key)) node.setAttribute('aria-label', t(key));
  }
  // Links to pages that exist per language (manual, specification).
  for (const node of root.querySelectorAll<HTMLAnchorElement>('a[data-i18n-href]')) {
    const key = node.dataset['i18nHref'] ?? '';
    if (isStringKey(key)) node.setAttribute('href', t(key));
  }
}

export function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className !== undefined) node.className = className;
  return node;
}

/** The limits of a slider in percent. */
export function percentRange(input: HTMLInputElement, limits: { readonly min: number; readonly max: number }): void {
  input.min = String(limits.min * 100);
  input.max = String(limits.max * 100);
}
