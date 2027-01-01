// A ticket: { id, subject, customerId | null, labels: string[], openedAt }. customerId is null when someone writes without an account.
// A customer: { id, name, blocked }. Support blocks customers who only send junk; their tickets carry no label.
export const openedSince = (tickets, since) => tickets.filter((t) => t.openedAt >= since).sort((a, b) => b.openedAt - a.openedAt);
export const isSpam = (ticket) => ticket.labels.includes('spam');
