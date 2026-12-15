// Room codes and invite links. A code is simply the room's name on the server.

// No 0/O, 1/I/L: codes get read out loud and typed on phones.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function newRoomCode(): string {
  return [...crypto.getRandomValues(new Uint32Array(5))].map((n) => LETTERS[n % LETTERS.length]).join('');
}

/** The room code in what someone typed or pasted (a code or a whole invite link), or null. */
export function parseRoomCode(input: string): string | null {
  let text = input.trim();
  if (text.includes('://')) text = URL.canParse(text) ? (new URL(text).searchParams.get('room') ?? '') : '';
  const code = text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  return code || null;
}

/** The address a friend opens to land in this room. `base` is the current page. */
export function inviteLink(code: string, base: string): string {
  const url = new URL(base);
  url.search = `?room=${code}`;
  url.hash = '';
  return url.toString();
}
