#!/usr/bin/env node
// UserPromptSubmit hook: surface open learnings that match the prompt, so past
// corrections and missing-check notes reach the agent at the moment they apply.
// Prints at most one line; fails open on any error. Never logs the prompt.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readEntries, ledgerPath } from '../scripts/learn.mjs';

const STOP = new Set(('the,a,an,and,or,but,if,then,else,for,to,of,in,on,at,by,with,from,as,is,are,was,were,be,been,it,its,this,that,these,those,you,your,we,our,they,them,he,she,his,her,not,no,do,does,did,have,has,had,will,would,can,could,should,may,might,must,shall,about,into,over,after,before,between,through,during,each,all,any,both,few,more,most,other,some,such,only,own,same,so,than,too,very,just,now,here,there,when,where,why,how,what,which,who,whom,please,add,fix,update,change,make,get,set,use,using,used,run,see,check,test,new,old,way,like,im,ive,lets,let').split(','));

export function terms(text) {
  return [...new Set(String(text).toLowerCase().match(/[a-z][a-z0-9_-]{3,}/g) || [])]
    .filter((w) => !STOP.has(w));
}

// Score = count of distinct prompt terms found in the entry's text.
// Returns up to `max` entries, best score first, ties newest first.
export function matchLearnings(prompt, entries, max = 2) {
  const ts = terms(prompt);
  if (ts.length < 2) return [];
  const tset = new Set(ts);
  return entries
    .filter((e) => e.status === 'open')
    .map((e, i) => {
      const hay = terms(`${e.summary} ${e.area || ''} ${e.evidence || ''}`);
      const score = hay.filter((w) => tset.has(w)).length;
      return { e, score, i };
    })
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score || b.i - a.i)
    .slice(0, max)
    .map((x) => x.e);
}

export const hintLine = (rows) => rows.length
  ? `Related learnings: ${rows.map((e) => `\`${e.summary}\` (${e.id})`).join('; ')}. Check them before repeating past work; resolve with learn.mjs when addressed.`
  : '';

async function main() {
  let raw = '';
  for await (const c of process.stdin) raw += c;
  const prompt = JSON.parse(raw).prompt;
  if (typeof prompt !== 'string' || prompt.trim().startsWith('/')) return;
  const rows = matchLearnings(prompt, readEntries(ledgerPath()));
  const line = hintLine(rows);
  if (line) process.stdout.write(line + '\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(() => {}).finally(() => process.exit(0));
