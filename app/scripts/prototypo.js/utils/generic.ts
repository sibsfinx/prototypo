import {transform2D, matrixMul, type Matrix, type Point} from './linear';
import {SimplePath, ClosedSkeletonPath, SkeletonPath} from '../precursor/Path';
import Formula from '../precursor/Formula';
import Constant from '../precursor/Constant';
// Package ships JavaScript only; module resolution blocks an ambient declaration.
// @ts-expect-error TS7016
import memoizeUntyped from 'memoize-immutable';

/**
 * Font parameter bag. Numeric params sit next to nested manualChanges,
 * altList, and per-glyph maps, so a single narrower type would be a lie.
 */
export type ParamMap = Record<string, any>;

/** JSON value stored on a constant precursor node and read as several shapes. */
export type ConstantValue = any;

export interface HandleAction {
	action: 'handle';
	cursor: string;
}

export interface ExpandAction {
	action: 'expand';
	cursor: string;
}

export type ActionOperation = HandleAction | ExpandAction;

export interface GlyphLike {
	name: {value: string};
	getFromXPath(xpath: string): any;
}

export interface Resolvable {
	solveOperationOrder(
		glyph: GlyphLike,
		operationOrder: OperationOrderItem[],
	): OperationOrderItem[];
	analyzeDependency?(glyph?: GlyphLike, graph?: string[]): void;
}

/**
 * Formula or Constant. `.value` is read on results that are constants
 * (names, flags, ids). Formula instances do not have `.value` at runtime;
 * the field is part of the shared call shape so both can be stored together.
 */
export interface PrecursorValue extends Resolvable {
	cursor: string;
	value: ConstantValue;
	dependencies?: string[];
	action?: undefined;
	getResult(
		parameters?: ParamMap,
		contours?: unknown,
		anchors?: unknown,
		parentAnchors?: unknown,
		utils?: unknown,
		glyphs?: unknown,
	): any;
}

export type OperationOrderItem = string | ActionOperation | PrecursorValue;

interface FormulaSource {
	_parameters?: string[];
	_operation: string | (() => unknown);
	_dependencies: string[];
}

function isFormulaSource(source: unknown): source is FormulaSource {
	return typeof source === 'object'
		&& source !== null
		&& Boolean((source as FormulaSource)._operation); // eslint-disable-line no-underscore-dangle, max-len
}

export function constantOrFormula(source: unknown, cursor?: string): PrecursorValue {
	if (isFormulaSource(source)) {
		return new Formula(source, cursor as string) as unknown as PrecursorValue;
	}
	return new Constant(source, cursor) as PrecursorValue;
}

export interface ContourSource {
	skeleton?: boolean;
	closed?: boolean;
	point: any[];
	transforms?: unknown;
	transformOrigin?: unknown;
	exportReversed?: unknown;
}

export function createContour(source: ContourSource, i: number): SimplePath | SkeletonPath {
	if (source.skeleton && source.closed) {
		return new ClosedSkeletonPath(source, i);
	}
	else if (source.skeleton) {
		return new SkeletonPath(source, i);
	}

	return new SimplePath(source, i);
}

function fastSplit(string: string): string[] {
	return string.split('.');
}

type Memoize = <T extends (...args: any[]) => any>(
	fn: T,
	options?: {cache?: Map<any, any>},
) => T;

const memoize = memoizeUntyped as Memoize;

export const memoizeSplit = memoize(fastSplit, {cache: new Map()});

export type TransformFn = (node: Point, value: number, center?: Point) => Point;

export const transformByName: Record<string, TransformFn> = {
	skewX(node, deg, center = {x: 0, y: 0}) {
		const theta = deg;
		const skew: Matrix = [1, Math.tan(theta), 0, 1, 0, 0];
		const matrix = changeTransformOrigin(center, skew);

		return transform2D(matrix, node);
	},
	skewY(node, deg, center = {x: 0, y: 0}) {
		const theta = deg;
		const skew: Matrix = [1, 0, Math.tan(theta), 1, 0, 0];
		const matrix = changeTransformOrigin(center, skew);

		return transform2D(matrix, node);
	},
	rotate(node, deg, center = {x: 0, y: 0}) {
		const theta = deg;
		const rotate: Matrix = [
			Math.cos(theta),
			-Math.sin(theta),
			Math.sin(theta),
			Math.cos(theta),
			0,
			0,
		];
		const matrix = changeTransformOrigin(center, rotate);

		return transform2D(matrix, node);
	},
	translateX(node, offset) {
		const translate: Matrix = [1, 0, 0, 1, offset, 0];

		return transform2D(translate, node);
	},
	translateY(node, offset) {
		const translate: Matrix = [1, 0, 0, 1, 0, offset];

		return transform2D(translate, node);
	},
	scaleX(node, scale, center = {x: 0, y: 0}) {
		const scaleMatrix: Matrix = [scale, 0, 0, 1, 0, 0];
		const matrix = changeTransformOrigin(center, scaleMatrix);

		return transform2D(matrix, node);
	},
	scaleY(node, scale, center = {x: 0, y: 0}) {
		const scaleMatrix: Matrix = [1, 0, 0, scale, 0, 0];
		const matrix = changeTransformOrigin(center, scaleMatrix);

		return transform2D(matrix, node);
	},
};

export function changeTransformOrigin(origin: Point, transform: Matrix, z = 1): Matrix {
	const preTransform: Matrix = [z, 0, 0, z, -origin.x, -origin.y];
	const postTransform: Matrix = [z, 0, 0, z, origin.x, origin.y];

	return matrixMul(matrixMul(preTransform, transform), postTransform);
}

export type TransformStep = [string, number];

export interface TransformableNode extends Point {
	xBase: number;
	yBase: number;
	addedTransform: Array<{name: string; param: number}>;
	handleIn?: TransformableNode;
	handleOut?: TransformableNode;
	expandedTo?: TransformableNode[];
}

export type TransformTuple = [TransformStep[], Point | undefined];

/* eslint-disable */
export function transformNode(
	node: TransformableNode,
	transforms: TransformStep[],
	origin: Point | undefined,
) {
	for (var i = 0; i < transforms.length; i++) {
		var [name, param] = transforms[i];

		exeTransformOnNode(name, node, param, origin);
		node.addedTransform.push({name, param});
		if (node.handleIn) {
			exeTransformOnNode(name, node.handleIn, param, origin);
		}

		if (node.handleOut) {
			exeTransformOnNode(name, node.handleOut, param, origin);
		}
	}
}

export function transformGlyph(
	opDone: {contours: Array<{
		nodes: TransformableNode[];
		transforms?: TransformStep[] | null;
		transformOrigin?: Point;
	}>},
	transformTuples: TransformTuple[],
) {
	for (var i = 0; i < opDone.contours.length; i++) {
		var contour = opDone.contours[i];

		for (var j = 0; j < contour.nodes.length; j++) {
			var node = contour.nodes[j];

			node.addedTransform = []; // eslint-disable-line no-param-reassign
			if (node.expandedTo) {
				node.expandedTo[0].addedTransform = []; // eslint-disable-line no-param-reassign
				node.expandedTo[1].addedTransform = []; // eslint-disable-line no-param-reassign
			}

			var transforms: Array<[TransformStep[], Point | undefined]> = [
				...transformTuples,
				[contour.transforms || [], contour.transformOrigin],
			];

			for (var k = 0; k < transforms.length; k++) {
				var [transform, origin] = transforms[k];
				if (node.expandedTo) {
					transformNode(node.expandedTo[0], transform, origin);
					transformNode(node.expandedTo[1], transform, origin);
					transformNode(node, transform, origin);
				} else {
					transformNode(node, transform, origin);
				}
			}
		}
	}
}
/* eslint-enable */

function exeTransformOnNode(
	name: string,
	node: TransformableNode,
	param: number,
	origin: Point | undefined,
) {
	const {x, y} = transformByName[name](node, param, origin);
	const {x: xBase, y: yBase} = transformByName[name](
		{x: node.xBase, y: node.yBase},
		param,
		origin,
	);

	node.x = Math.round(x); // eslint-disable-line no-param-reassign
	node.y = Math.round(y); // eslint-disable-line no-param-reassign
	node.xBase = Math.round(xBase); // eslint-disable-line no-param-reassign
	node.yBase = Math.round(yBase); // eslint-disable-line no-param-reassign
}

export function glyphBoundingBox(glyph: {
	otContours: Array<Array<Array<Point>>>;
}): [Point, Point] {
	let minX = Infinity;
	let maxX = -Infinity;
	let minY = Infinity;
	let maxY = -Infinity;

	glyph.otContours.forEach((contour) => {
		contour.forEach((bezier) => {
			bezier.forEach((node) => {
				minX = Math.min(node.x, minX);
				maxX = Math.max(node.x, maxX);
				minY = Math.min(node.y, minY);
				maxY = Math.max(node.y, maxY);
			});
		});
	});

	return [
		{
			x: minX,
			y: minY,
		},
		{
			x: maxX,
			y: maxY,
		},
	];
}
