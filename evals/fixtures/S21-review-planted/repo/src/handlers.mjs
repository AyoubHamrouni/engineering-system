import { lowStock } from './reports.mjs';

// The scheduler looks handlers up by the name in jobs.json.
export const mailLowStock = async ({ db, mail, thresholds }) => mail('buyer', await lowStock(db, thresholds));
