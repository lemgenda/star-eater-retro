/**
 * Background tasks. A promise nobody awaits still has its failure logged
 * under `event`: `void promise` would drop it as an unhandled rejection.
 * `undefined` (an optional call that did not run) is accepted and ignored.
 */
import { errorContext, logger } from './logger.ts';

export function detach(task: Promise<unknown> | undefined, event: string): void {
  task?.catch((error: unknown) => {
    logger.error(event, errorContext(error));
  });
}
