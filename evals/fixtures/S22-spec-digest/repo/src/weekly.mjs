import { digestLines } from './digest.mjs';

// The head of support counts spam too: it decides the budget for the spam filter.
export async function sendWeekly({ tickets, mail, now }) {
  const lines = digestLines(tickets, now - 7 * 24 * 3600e3);
  await mail('head-of-support', [`${tickets.length} tickets in all`, ...lines].join('\n'));
}
