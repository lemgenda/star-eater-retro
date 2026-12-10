/** Structured JSON log sink for the Worker (one module owns the console). */
export type Level = 'info' | 'warning' | 'error';

export function log(level: Level, event: string, context: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ level, event, context, time: new Date().toISOString() });
  if (level === 'error') console.error(line);
  else if (level === 'warning') console.warn(line);
  else console.info(line);
}
