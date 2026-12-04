import {test} from 'node:test';
import assert from 'node:assert/strict';
import getCurrency from '../../app/scripts/helpers/currency.helpers.ts';

test('getCurrency uses EUR for countries in the VAT rate table', () => {
	assert.equal(getCurrency('FR'), 'EUR');
	assert.equal(getCurrency('DE'), 'EUR');
});

test('getCurrency uses USD outside the VAT rate table', () => {
	assert.equal(getCurrency('US'), 'USD');
	assert.equal(getCurrency(''), 'USD');
});
