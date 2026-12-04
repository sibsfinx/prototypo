import type {GlyphLike, OperationOrderItem} from '../utils/generic';

export default class Constant {
	declare cursor: string;

	declare value: any;

	constructor(value: any, cursor?: string) {
		this.cursor = cursor as string;
		this.value = value;
	}

	analyzeDependency(): undefined {
		return undefined;
	}

	getResult(): any {
		return this.value;
	}

	getNecessaryOperation(): never[] {
		return [];
	}

	solveOperationOrder(
		glyph: GlyphLike,
		operationOrder: OperationOrderItem[],
	): OperationOrderItem[] {
		const result: OperationOrderItem[] = [];

		if (operationOrder.indexOf(this.cursor) === -1) {
			result.push(this.cursor);
		}

		return result;
	}
}
