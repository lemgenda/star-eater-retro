/** Route structured logs to an in-memory sink so tests can assert on them. */
import { beforeEach } from 'vitest';
import { configureLogger, type LogRecord } from '../js/modules/core/logger.ts';

export const logRecords: LogRecord[] = [];

beforeEach(() => {
  logRecords.length = 0;
  configureLogger({
    sink: (record) => {
      logRecords.push(record);
    },
    minLevel: 'debug',
  });
});
