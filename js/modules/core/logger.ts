/** Structured logger. The only module allowed to touch the console. */
export type LogLevel = 'debug' | 'info' | 'warning' | 'error';

export interface LogRecord {
  readonly level: LogLevel;
  readonly event: string;
  readonly context: Readonly<Record<string, unknown>>;
  readonly time: string;
}

export type LogSink = (record: LogRecord) => void;

const rank: Record<LogLevel, number> = { debug: 0, info: 1, warning: 2, error: 3 };

/* The console sink is the single sanctioned console use in the codebase
 * (allowed for this file only in eslint.config.ts). */
const consoleSink: LogSink = (record) => {
  const line = JSON.stringify(record);
  switch (record.level) {
    case 'error':
      console.error(line);
      break;
    case 'warning':
      console.warn(line);
      break;
    case 'info':
      console.info(line);
      break;
    case 'debug':
      console.debug(line);
      break;
  }
};

let sink: LogSink = consoleSink;
let minLevel: LogLevel = 'info';

export function configureLogger(options: { sink?: LogSink; minLevel?: LogLevel }): void {
  if (options.sink !== undefined) sink = options.sink;
  if (options.minLevel !== undefined) minLevel = options.minLevel;
}

function write(level: LogLevel, event: string, context: Record<string, unknown>): void {
  if (rank[level] < rank[minLevel]) return;
  sink({ level, event, context, time: new Date().toISOString() });
}

export const logger = {
  debug: (event: string, context: Record<string, unknown> = {}): void => {
    write('debug', event, context);
  },
  info: (event: string, context: Record<string, unknown> = {}): void => {
    write('info', event, context);
  },
  warning: (event: string, context: Record<string, unknown> = {}): void => {
    write('warning', event, context);
  },
  error: (event: string, context: Record<string, unknown> = {}): void => {
    write('error', event, context);
  },
};

/** Normalise an unknown thrown value for log context. */
export function errorContext(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return { name: error.name, message: error.message };
  }
  return { value: String(error) };
}
