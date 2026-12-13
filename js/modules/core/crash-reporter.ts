/**
 * Crash reporter: routes uncaught errors and unhandled promise rejections to
 * the structured logger, so no failure reaches the console unreported.
 */
import { errorContext, logger } from './logger.ts';

/** The slice of `window` the reporter listens on (injected for tests). */
export interface CrashSource {
  addEventListener(type: 'error', listener: (event: ErrorEvent) => void): void;
  addEventListener(type: 'unhandledrejection', listener: (event: PromiseRejectionEvent) => void): void;
  removeEventListener(type: 'error', listener: (event: ErrorEvent) => void): void;
  removeEventListener(type: 'unhandledrejection', listener: (event: PromiseRejectionEvent) => void): void;
}

/** Start reporting; returns a disposer that stops it. */
export function installCrashReporter(source: CrashSource): () => void {
  const onError = (event: ErrorEvent): void => {
    logger.error('app.uncaughtError', {
      ...errorContext(event.error ?? event.message),
      source: event.filename,
      line: event.lineno,
    });
  };
  const onRejection = (event: PromiseRejectionEvent): void => {
    logger.error('app.unhandledRejection', errorContext(event.reason));
  };
  source.addEventListener('error', onError);
  source.addEventListener('unhandledrejection', onRejection);
  return () => {
    source.removeEventListener('error', onError);
    source.removeEventListener('unhandledrejection', onRejection);
  };
}
