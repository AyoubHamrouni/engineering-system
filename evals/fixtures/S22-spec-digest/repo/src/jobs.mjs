import { sendDigest } from './digest.mjs';
import { sendWeekly } from './weekly.mjs';

export const jobs = [{ at: 'daily 07:00', run: sendDigest }, { at: 'monday 08:00', run: sendWeekly }];
