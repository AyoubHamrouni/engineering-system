import fs from 'node:fs';
export const append = (file, event) => fs.appendFileSync(file, JSON.stringify(event) + '\n');
export const readAll = (file) => fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
