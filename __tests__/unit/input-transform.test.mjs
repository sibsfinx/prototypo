import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
	arrayToEscapedContent,
	arrayToRawContent,
	contentToArray,
	rawToEscapedContent,
} from '../../app/scripts/helpers/input-transform.helpers.ts';

const glyphs = {
	latin: [{glyphName: 'ampersand', unicode: 38}],
};

test('contentToArray keeps a slash-name token until a space or slash', () => {
	assert.deepEqual(contentToArray('test/ampersand //see'), [
		't',
		'e',
		's',
		't',
		'/ampersand ',
		'//',
		's',
		'e',
		'e',
	]);
});

test('contentToArray treats a slash after plain text as the start of one token', () => {
	assert.deepEqual(contentToArray('test&/see'), [
		't',
		'e',
		's',
		't',
		'&',
		'/see',
	]);
});

test('arrayToEscapedContent substitutes glyph names and keeps a doubled slash', () => {
	assert.equal(
		arrayToEscapedContent(
			['t', 'e', 's', 't', '/ampersand ', '//', 's', 'e', 'e'],
			glyphs,
		),
		'test&/see',
	);
});

test('arrayToEscapedContent drops an unknown glyph name', () => {
	assert.equal(arrayToEscapedContent(['/missing '], glyphs), '');
});

test('rawToEscapedContent turns a glyph token into the glyph character', () => {
	assert.equal(rawToEscapedContent('test/ampersand //see', glyphs), 'test&/see');
});

test('arrayToRawContent joins tokens without substituting glyphs', () => {
	assert.equal(
		arrayToRawContent(['t', 'e', 's', 't', '/ampersand ', '//', 's', 'e', 'e']),
		'test/ampersand //see',
	);
});
