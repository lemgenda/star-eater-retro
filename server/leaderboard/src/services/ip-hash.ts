/** Salted SHA-256 of the client address; the plain address is never stored. */
export async function ipHash(salt: string, ip: string | null): Promise<string | null> {
  if (ip === null || ip === '') return null;
  const data = new TextEncoder().encode(`${salt}${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const clientIp = (request: Request): string | null => request.headers.get('cf-connecting-ip');
