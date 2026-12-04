import _mapValues from 'lodash/mapValues';
import _take from 'lodash/take';
import _difference from 'lodash/difference';

import {round2D} from '../utils/linear';

import {constantOrFormula, type OperationOrderItem, type PrecursorValue} from '../utils/generic';

import Node, {type NodeSource} from './Node';

const EXPAND_WIDTH = '.expand.width';
const EXPAND_ANGLE = '.expand.angle';
const EXPAND_DISTR = '.expand.distr';

export interface ComputedExpand {
	width: number;
	angle: number;
	distr: number;
	baseWidth: number;
	baseAngle: number;
	baseDistr: number;
}

export interface ComputedExpandNode {
	x: number;
	y: number;
	expand: ComputedExpand;
}

export interface ExpandedPoint {
	x: number;
	y: number;
	xBase: number;
	yBase: number;
}

export default class ExpandingNode extends Node {
	constructor(source: NodeSource, i?: number, j?: number) {
		super(source, i, j);
		if (source.expand) {
			this.expanding = true;
			this.expand = _mapValues(source.expand, (item, key) =>
				constantOrFormula(item, `${this.cursor}expand.${key}`),
			);
		}
		else if (source.expandedTo) {
			this.expanding = false;
			this.expandedTo = source.expandedTo.map(
				(point, k) =>
					new Node(
						point,
						undefined,
						undefined,
						`${this.cursor}expandedTo.${k}.`,
					),
			);
		}
	}

	readyToExpand(ops: OperationOrderItem[], index = ops.length - 1): boolean {
		const cursorToLook = [
			`${this.cursor}expand.width`,
			`${this.cursor}expand.distr`,
			`${this.cursor}expand.angle`,
			`${this.cursor}x`,
			`${this.cursor}y`,
		];

		const done = _take(ops, index + 1);

		// if all the op are done we should have a length 5 short because
		// we removed the 5 necessary cursor
		return (
			_difference(done, cursorToLook).length
			=== done.length - cursorToLook.length
		);
	}

	static applyExpandChange(
		computedNode: ComputedExpandNode,
		changes: Record<string, number | undefined>,
		cursor: string,
	): ComputedExpandNode {
		/* eslint-disable no-param-reassign */
		computedNode.expand.baseWidth = computedNode.expand.width;
		computedNode.expand.baseDistr = computedNode.expand.distr;
		computedNode.expand.baseAngle = computedNode.expand.angle;
		computedNode.expand.width
			= computedNode.expand.baseWidth * (changes[cursor + EXPAND_WIDTH] || 1);
		computedNode.expand.angle
			= computedNode.expand.baseAngle + (changes[cursor + EXPAND_ANGLE] || 0);
		computedNode.expand.distr
			= computedNode.expand.baseDistr + (changes[cursor + EXPAND_DISTR] || 0);
		return computedNode;
		/* eslint-disable no-param-reassign */
	}

	static expand(computedNode: ComputedExpandNode): [ExpandedPoint, ExpandedPoint] {
		const {
			x,
			y,
			expand: {width, angle, distr, baseWidth, baseAngle, baseDistr},
		} = computedNode;

		return [
			{
				x: Math.round(x - Math.cos(angle) * width * distr),
				y: Math.round(y - Math.sin(angle) * width * distr),
				xBase: Math.round(x - Math.cos(angle) * width * distr),
				yBase: Math.round(y - Math.sin(angle) * width * distr),
			},
			{
				x: Math.round(x + Math.cos(angle) * width * (1 - distr)),
				y: Math.round(y + Math.sin(angle) * width * (1 - distr)),
				xBase: Math.round(x + Math.cos(angle) * width * (1 - distr)),
				yBase: Math.round(y + Math.sin(angle) * width * (1 - distr)),
			},
		];
	}
}
