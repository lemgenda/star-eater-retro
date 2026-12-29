/** Where each page starts: `fits` tries the entries from `start` up to `end`. */
export function pageStarts(count: number, fits: (start: number, end: number) => boolean): number[] {
  const starts = [0];
  let start = 0;
  while (start < count && !fits(start, count)) {
    // The largest number of entries that fits; one always shows, however high it is.
    let low = 1;
    let high = count - start - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (fits(start, start + middle)) low = middle;
      else high = middle - 1;
    }
    start += low;
    if (start < count) starts.push(start);
  }
  return starts;
}
