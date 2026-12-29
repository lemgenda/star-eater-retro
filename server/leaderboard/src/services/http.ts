/** JSON responses and typed HTTP errors. */
import type { ErrorCode } from '../../../../shared/leaderboard-contract.ts';

export class HttpError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly reason: string | undefined;
  readonly retryAfter: number | undefined;

  constructor(status: number, code: ErrorCode, reason?: string, retryAfter?: number) {
    super(reason ?? code);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.reason = reason;
    this.retryAfter = retryAfter;
  }
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });
}

export function errorResponse(error: HttpError): Response {
  const headers: Record<string, string> = {};
  if (error.retryAfter !== undefined) headers['retry-after'] = String(error.retryAfter);
  return json(
    {
      error: error.code,
      ...(error.reason === undefined ? {} : { reason: error.reason }),
      ...(error.retryAfter === undefined ? {} : { retryAfter: error.retryAfter }),
    },
    error.status,
    headers,
  );
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new HttpError(400, 'badRequest', 'Body is not valid JSON');
  }
}

/** The answer for a link from an email that no longer counts. */
export const linkInvalid = (): HttpError => new HttpError(400, 'linkInvalid', 'This link has expired or was already used');
