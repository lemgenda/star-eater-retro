/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import { formatMessageBody } from '../../js/modules/ui/message-format.ts';

describe('formatMessageBody', () => {
  it('renders headings, paragraphs, bullet lists, and numbered lists safely', () => {
    const body = [
      'Hello Beta Testers,',
      '',
      'What changed today:',
      '- Shorter enemy beams.',
      '- Faster upgrades.',
      '',
      'Please test:',
      '1. Touch play.',
      '2. <script>alert(1)</script>',
    ].join('\n');

    const root = document.createElement('div');
    root.append(...formatMessageBody(body));

    expect(root.querySelectorAll('.message-heading')).toHaveLength(2);
    expect(root.querySelector('.message-heading')?.textContent).toBe('What changed today:');
    expect([...root.querySelectorAll('ul > li')].map((li) => li.textContent)).toEqual([
      'Shorter enemy beams.',
      'Faster upgrades.',
    ]);
    expect([...root.querySelectorAll('ol > li')].map((li) => li.textContent)).toEqual([
      'Touch play.',
      '<script>alert(1)</script>',
    ]);
    expect(root.querySelector('script')).toBeNull();
  });
});
