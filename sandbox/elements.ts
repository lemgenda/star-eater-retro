/** Small builders for the tool pages of the sandbox. */
export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  if (className !== '') made.className = className;
  if (text !== '') made.textContent = text;
  return made;
}

/** A table row whose first cell names it. */
export function tableRow(name: string, ...cells: readonly (string | Node)[]): HTMLTableRowElement {
  const row = element('tr');
  const head = element('th', '', name);
  head.scope = 'row';
  row.append(head, ...cells.map((cell) => {
    const made = element('td');
    made.append(cell);
    return made;
  }));
  return row;
}
