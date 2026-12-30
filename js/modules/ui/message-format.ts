/**
 * Turns plain-text announcements and staff messages into structured,
 * XSS-safe DOM nodes (paragraphs, section headings, bullet and numbered
 * lists). Uses `textContent` only so arbitrary text never executes HTML.
 */
import { make } from './dom.ts';

const BULLET = /^-\s+(.+)$/;
const NUMBERED = /^\d+\.\s+(.+)$/;

export function formatMessageBody(body: string): HTMLElement[] {
  const nodes: HTMLElement[] = [];
  let list: HTMLUListElement | HTMLOListElement | null = null;
  let afterBreak = true;

  const closeList = (): void => {
    list = null;
  };

  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '') {
      closeList();
      afterBreak = true;
      continue;
    }

    const bullet = BULLET.exec(line);
    if (bullet?.[1] !== undefined) {
      if (!(list instanceof HTMLUListElement)) {
        list = make('ul');
        nodes.push(list);
      }
      list.append(make('li', bullet[1]));
      afterBreak = false;
      continue;
    }

    const numbered = NUMBERED.exec(line);
    if (numbered?.[1] !== undefined) {
      if (!(list instanceof HTMLOListElement)) {
        list = make('ol');
        nodes.push(list);
      }
      list.append(make('li', numbered[1]));
      afterBreak = false;
      continue;
    }

    closeList();
    const isHeading = afterBreak && line.endsWith(':') && line.length <= 64;
    nodes.push(make('p', line, isHeading ? 'message-heading' : undefined));
    afterBreak = false;
  }

  return nodes;
}
