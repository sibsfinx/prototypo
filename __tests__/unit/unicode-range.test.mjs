import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getUnicodeRange} from '../../app/scripts/opentype/os2.ts';

test('getUnicodeRange maps Basic Latin, Latin-1, and Cyrillic to OS/2 bit indexes', () => {
	assert.equal(getUnicodeRange(0x41), 0);
	assert.equal(getUnicodeRange(0x00e9), 1);
	assert.equal(getUnicodeRange(0x0410), 9);
});

test('getUnicodeRange returns -1 outside the OS/2 range table', () => {
	assert.equal(getUnicodeRange(0x110000), -1);
});
