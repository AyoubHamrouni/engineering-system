import test from 'node:test'; import assert from 'node:assert/strict';
import { issue, verify } from '../src/session.mjs'; import { handle } from '../src/server.mjs';
test('a fresh token signs the user in', () => assert.equal(verify(issue('ana', 's'), 's'), 'ana'));
test('a forged token is refused', () => assert.equal(handle({ token: issue('ana', 'other') }, 's').status, 401));
