/** Hands the user a file of the sandbox: `value` as readable JSON. */
export function saveFile(name: string, value: unknown): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The browser reads the file after the click; without its address the download would end.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
