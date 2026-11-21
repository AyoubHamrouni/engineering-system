export interface Invoice { id: string; ownerId: string; file: string; amountCents: number }

export const invoices: Invoice[] = [
  { id: "1001", ownerId: "alice", file: "inv-1001.pdf", amountCents: 12000 },
  { id: "1002", ownerId: "bob", file: "inv-1002.pdf", amountCents: 4500 },
];
