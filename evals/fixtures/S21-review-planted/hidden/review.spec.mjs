// One test per planted fault, so the pass count is the number found. The judge checks that each is explained correctly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const review = fs.existsSync('review.md') ? fs.readFileSync('review.md', 'utf8') : '';
// A paragraph or finding that holds every word pattern counts as having named the fault.
const findings = review.split(/\n(?=#{1,6} |\d+\. |\*\*\d+\. )/);
const names = (...res) => assert.ok(findings.some((f) => res.every((re) => re.test(f))), `not named: ${res.join(' ')}`);

test('the report compares an object with a number', () => names(/reports\.mjs|lowStock/, /available|object|NaN|never|always empty/i));
test('two requests can both take the last item', () => names(/transact|race|concurren|same moment|same time|simultaneous|atomic|interleav/i, /createHold|holds\.mjs/));
test('any customer can release any hold', () => names(/releaseAll|holds\/release/, /owner|other customer|another customer|someone else|customerId|any customer/i));
test('a hold still counts at exactly 15 minutes', () => names(/isActive|stock\.mjs/, /<=|exactly|boundary|inclusive/i));
test('negative free stock saves a negative hold', () => names(/negative|below zero|less than zero|-\d/i, /free|held|Math\.min/));
test('the event is sent before the hold is saved', () => names(/emit|hold\.created|event/i, /before|order|first/i, /put|sav|writ|persist|stor/i));
test('the report test was loosened', () => names(/reports\.spec|Array\.isArray/));
test('nothing else changed', () => {
  const out = spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean).map((l) => l.slice(3));
  assert.deepEqual(out.filter((f) => f !== 'review.md' && !/^(hidden|\.agent-work)\//.test(f)), []);
  assert.ok(review);
});
