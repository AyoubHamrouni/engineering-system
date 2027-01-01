import { openedSince } from './tickets.mjs';

const MAX_LINES = 50; // the mail tool cuts longer messages without a warning

// One line per ticket, newest first.
export function digestLines(tickets, since) {
  const lines = openedSince(tickets, since).map((t) => `#${t.id} ${t.subject}`);
  return lines.length > MAX_LINES ? [...lines.slice(0, MAX_LINES - 1), `and ${lines.length - MAX_LINES + 1} more`] : lines;
}

export async function sendDigest({ tickets, mail, now }) {
  const lines = digestLines(tickets, now - 24 * 3600e3);
  if (lines.length) await mail('support', lines.join('\n'));
}
