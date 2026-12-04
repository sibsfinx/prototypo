import _forOwn from 'lodash/forOwn';
import _find from 'lodash/find';

import {
	constantOrFormula,
	type ExpandAction,
	type GlyphLike,
	type OperationOrderItem,
	type PrecursorValue,
	type Resolvable,
} from '../utils/generic';
import Formula from './Formula';

export interface NodeSource {
	dirIn?: unknown;
	dirOut?: unknown;
	type?: string | null;
	typeIn?: unknown;
	typeOut?: unknown;
	transforms?: unknown;
	transformOrigin?: unknown;
	x?: unknown;
	y?: unknown;
	tensionIn?: unknown;
	tensionOut?: unknown;
	expand?: Record<string, unknown>;
	expandedTo?: NodeSource[];
}

interface NodeOwn {
	cursor: string;
	type: string | null;
	nodeAddress: Resolvable;
	dirIn: Resolvable;
	dirOut: Resolvable;
	typeIn: Resolvable;
	typeOut: Resolvable;
	tensionIn: Resolvable;
	tensionOut: Resolvable;
	transforms: Resolvable;
	transformOrigin: Resolvable;
	x: Resolvable;
	y: Resolvable;
	expand?: Record<string, Resolvable>;
	expandedTo?: Resolvable[];
	expanding?: boolean;
}

export default class Node {
	declare cursor: string;

	declare nodeAddress: PrecursorValue;

	declare dirIn: PrecursorValue;

	declare dirOut: PrecursorValue;

	declare type: string | null;

	declare typeIn: PrecursorValue;

	declare typeOut: PrecursorValue;

	declare tensionIn: PrecursorValue;

	declare tensionOut: PrecursorValue;

	declare transforms: PrecursorValue;

	declare transformOrigin: PrecursorValue;

	declare x: PrecursorValue;

	declare y: PrecursorValue;

	declare expand?: Record<string, PrecursorValue>;

	declare expandedTo?: Node[];

	declare expanding?: boolean;

	constructor(source: NodeSource, i?: number, j?: number, expandedCursor?: string) {
		const {
			dirIn,
			dirOut,
			type,
			typeIn,
			typeOut,
			transforms,
			transformOrigin,
			x,
			y,
			tensionIn,
			tensionOut,
		} = source;

		const cursor = expandedCursor || `contours.${i}.nodes.${j}.`;

		/* eslint-disable no-negated-condition */
		this.cursor = cursor;
		this.nodeAddress = constantOrFormula(cursor, `${cursor}nodeAddress`);
		this.dirIn
			= dirIn !== undefined
				? constantOrFormula(dirIn, `${cursor}dirIn`)
				: constantOrFormula(null, `${cursor}dirIn`);
		this.dirOut
			= dirOut !== undefined
				? constantOrFormula(dirOut, `${cursor}dirOut`)
				: constantOrFormula(null, `${cursor}dirOut`);
		// simplify by having just typeIn and typeOut
		this.type = type || null;
		this.typeIn
			= typeIn !== undefined
				? constantOrFormula(typeIn, `${cursor}typeIn`)
				: constantOrFormula(this.type, `${cursor}typeIn`);
		this.typeOut
			= typeOut !== undefined
				? constantOrFormula(typeOut, `${cursor}typeOut`)
				: constantOrFormula(this.type, `${cursor}typeOut`);
		this.tensionIn
			= tensionIn !== undefined
				? constantOrFormula(tensionIn, `${cursor}tensionIn`)
				: constantOrFormula(1, `${cursor}tensionIn`);
		this.tensionOut
			= tensionOut !== undefined
				? constantOrFormula(tensionOut, `${cursor}tensionOut`)
				: constantOrFormula(1, `${cursor}tensionOut`);
		this.transforms
			= transforms !== undefined
				? constantOrFormula(transforms, `${cursor}transforms`)
				: constantOrFormula(null, `${cursor}transforms`);
		this.transformOrigin = transformOrigin
			? constantOrFormula(transformOrigin, `${cursor}transformOrigin`)
			: constantOrFormula(null, `${cursor}transformOrigin`);
		this.x
			= x !== undefined
				? constantOrFormula(x, `${cursor}x`)
				: constantOrFormula(null, `${cursor}x`);
		this.y
			= y !== undefined
				? constantOrFormula(y, `${cursor}y`)
				: constantOrFormula(null, `${cursor}y`);
		/* eslint-enable no-negated-condition */
	}

	solveOperationOrder(
		glyph: GlyphLike,
		operationOrder: OperationOrderItem[],
	): OperationOrderItem[] {
		const result: OperationOrderItem[] = [];

		_forOwn(this as NodeOwn, (value, key) => {
			if (value !== null && key !== 'cursor' && key !== 'type') {
				if (key === 'expand') {
					_forOwn(value as Record<string, Resolvable>, (item) => {
						result.push(
							...item.solveOperationOrder(glyph, [
								...operationOrder,
								...result,
							]),
						);
					});
				}
				else if (key === 'expandedTo') {
					(value as Resolvable[]).forEach((item) => {
						result.push(
							...item.solveOperationOrder(glyph, [
								...operationOrder,
								...result,
							]),
						);
					});
				}
				else if (key !== 'expanding') {
					result.push(
						...(value as Resolvable).solveOperationOrder(glyph, [
							...operationOrder,
							...result,
						]),
					);
				}

				if (typeof (this as {readyToExpand?: unknown}).readyToExpand === 'function') {
					const opToAdd: ExpandAction = {
						action: 'expand',
						cursor: this.cursor.substring(0, this.cursor.length - 1),
					};

					if (
						(this as unknown as {
							readyToExpand: (ops: OperationOrderItem[]) => boolean;
						}).readyToExpand([...operationOrder, ...result])
						&& !_find([...operationOrder, ...result], opToAdd)
					) {
						result.push(opToAdd);
					}
				}
			}
		});

		return result;
	}

	analyzeDependency(glyph: GlyphLike, graph?: string[]): void {
		_forOwn(this as NodeOwn, (value, key) => {
			if (value instanceof Formula && key !== 'cursor') {
				if (key === 'expand') {
					_forOwn(value as unknown as Record<string, Formula>, (item) => {
						item.analyzeDependency(glyph, graph);
					});
				}
				else if (key === 'expandedTo') {
					(value as unknown as Array<{
						analyzeDependency(glyph: GlyphLike, graph?: string[]): void;
					}>).forEach((item) => {
						item.analyzeDependency(glyph, graph);
					});
				}
				else {
					value.analyzeDependency(glyph, graph);
				}
			}
		});
	}
}
