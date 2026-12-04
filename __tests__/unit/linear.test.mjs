import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
	add2D,
	arcToCubicBezier,
	distance2D,
	dot2D,
	matrixMul,
	normalize2D,
	transform2D,
} from '../../app/scripts/prototypo.js/utils/linear.ts';

test('distance2D is the Euclidean length, not a point', () => {
	assert.equal(distance2D({x: 0, y: 0}, {x: 3, y: 4}), 5);
});

test('transform2D applies a translation matrix', () => {
	assert.deepEqual(transform2D([1, 0, 0, 1, 10, -2], {x: 3, y: 4}), {
		x: 13,
		y: 2,
	});
});

test('matrixMul leaves a matrix unchanged when either side is the identity', () => {
	const scale = [2, 0, 0, 3, 4, 5];
	const identity = [1, 0, 0, 1, 0, 0];

	assert.deepEqual(matrixMul(identity, scale), scale);
	assert.deepEqual(matrixMul(scale, identity), scale);
});

test('dot2D and normalize2D use the vector length', () => {
	assert.equal(dot2D({x: 1, y: 2}, {x: 3, y: 4}), 11);
	const unit = normalize2D({x: 3, y: 4});

	assert.ok(Math.abs(unit.x - 0.6) < 1e-12);
	assert.ok(Math.abs(unit.y - 0.8) < 1e-12);
	assert.ok(Math.abs(distance2D({x: 0, y: 0}, unit) - 1) < 1e-12);
});

test('arcToCubicBezier endpoints sit on the ellipse', () => {
	const [start, , , end] = arcToCubicBezier(2, 1, 0, 0.25);

	assert.deepEqual(add2D(start, {x: 0, y: 0}), {x: 2, y: 0});
	assert.ok(Math.abs(end.x) < 1e-10);
	assert.equal(end.y, 1);
});
