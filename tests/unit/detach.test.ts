import { describe, expect, it } from 'vitest';
import { detach } from '../../js/modules/core/detach.ts';
import { logRecords } from '../setup.ts';

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('detach', () => {
  it('logs a rejected background task under its event', async () => {
    detach(Promise.reject(new Error('gone')), 'test.taskRejected');
    await settle();
    expect(logRecords).toHaveLength(1);
    expect(logRecords[0]).toMatchObject({ level: 'error', event: 'test.taskRejected', context: { message: 'gone' } });
  });

  it('stays quiet for a task that resolves or never ran', async () => {
    detach(Promise.resolve(1), 'test.taskRejected');
    detach(undefined, 'test.taskRejected');
    await settle();
    expect(logRecords).toHaveLength(0);
  });
});
