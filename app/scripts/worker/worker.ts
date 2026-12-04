import FontPrecursor, {type FontJson} from '../prototypo.js/precursor/FontPrecursor';
import {fontToSfntTable, type SfntFontSource} from '../opentype/font';

interface BuiltGlyph {
	unicode?: number;
	spacingLeft: number;
	baseSpacingLeft: number;
	spacingRight: number;
	baseSpacingRight: number;
	advanceWidth: number;
}

interface BuiltFont {
	glyphs: BuiltGlyph[];
}

interface FontMaker {
	constructFont(params: unknown, subset: unknown): BuiltFont;
}

interface CreateFontMessage {
	type: 'createFont';
	id: string;
	data: Array<{name: string; json: unknown}>;
}

interface ReloadFontMessage {
	type: 'reloadFont';
	id: string;
	data: {name: string; json: unknown};
}

interface ConstructFontData {
	name: string;
	params: unknown;
	subset: unknown;
	familyName?: string;
	styleName?: string;
	weight: number;
	width: number;
	foundry?: string;
	foundryUrl?: string;
	designer?: string;
	designerUrl?: string;
	italic?: boolean;
	forExport?: boolean;
}

interface ConstructFontMessage {
	type: 'constructFont';
	id: string;
	data: ConstructFontData;
}

type WorkerMessage =
	| CreateFontMessage
	| ReloadFontMessage
	| ConstructFontMessage;

const fonts: Record<string, FontMaker> = {};

const Utf8Encoder = TextEncoder as unknown as new (label?: string) => TextEncoder;

/* eslint-disable no-bitwise */
/* eslint-disable prefer-numeric-literals */
const getfsSelection = (weight: number, italic?: boolean): number =>
	(weight > 500
		? parseInt('0000000000100000', 2)
		: parseInt('0000000001000000', 2))
	| (italic ? parseInt('0000000000000001', 2) : parseInt('0000000000000000', 2));

/* eslint-disable no-restricted-globals */

// Layout of array is [
//   number of glyphs,
//   unicode,
//   advanceWidth,
//   spacingLeft,
//   spacingRight,
//   unicode,...
//   ]
function getFontValuesArray(font: BuiltFont): Uint8Array {
	const glyphValuesArray: number[] = [];
	let length = 0;

	for (let i = 0; i < font.glyphs.length; i++) {
		const {
			unicode,
			spacingLeft,
			baseSpacingLeft,
			spacingRight,
			baseSpacingRight,
			advanceWidth,
		} = font.glyphs[i];

		if (unicode) {
			length++;
			glyphValuesArray.push(unicode);
			glyphValuesArray.push(advanceWidth);
			glyphValuesArray.push(spacingLeft);
			glyphValuesArray.push(baseSpacingLeft);
			glyphValuesArray.push(spacingRight);
			glyphValuesArray.push(baseSpacingRight);
		}
	}

	glyphValuesArray.unshift(length);

	const intArray = new Int32Array(glyphValuesArray);

	return new Uint8Array(intArray.buffer);
}

self.onmessage = (e: MessageEvent<WorkerMessage>) => {
	switch (e.data.type) {
	case 'createFont': {
		e.data.data.forEach((typedata) => {
			fonts[typedata.name] = new FontPrecursor(typedata.json as FontJson) as FontMaker;
		});

		self.postMessage({id: e.data.id});
		break;
	}
	case 'reloadFont': {
		fonts[e.data.data.name] = new FontPrecursor(e.data.data.json as FontJson) as FontMaker;

		self.postMessage({id: e.data.id});
		break;
	}
	case 'constructFont': {
		const font = fonts[e.data.data.name].constructFont(
			e.data.data.params,
			e.data.data.subset,
		);

		const arrayBuffer = fontToSfntTable({
			...font,
			fontFamily: {en: e.data.data.familyName || 'Prototypo web font'},
			fontSubfamily: {en: e.data.data.styleName || 'Regular'},
			postScriptName: {},
			unitsPerEm: 1024,
			usWeightClass: e.data.data.weight,
			usWidthClass: e.data.data.width,
			manufacturer: e.data.data.foundry,
			manufacturerURL: e.data.data.foundryUrl,
			designer: e.data.data.designer,
			designerURL: e.data.data.designerUrl,
			fsSelection: getfsSelection(e.data.data.weight, e.data.data.italic),
		} as unknown as SfntFontSource);

		if (e.data.data.forExport) {
			const textEncoder = new Utf8Encoder('utf-8');
			const encodedId = textEncoder.encode(e.data.id);
			const resultBuffer = new Uint8Array(
				1
					+ encodedId.byteLength // ids plus length of ids
						+ arrayBuffer.byteLength,
			);

			resultBuffer.set(
				[encodedId.byteLength, ...encodedId, ...arrayBuffer],
				0,
			);

			self.postMessage(resultBuffer.buffer);
		}
		else {
			const textEncoder = new Utf8Encoder('utf-8');
			const encodedId = textEncoder.encode(e.data.id);
			const glyphValuesArray = getFontValuesArray(font);
			const resultBuffer = new Uint8Array(
				glyphValuesArray.byteLength
					+ 1
					+ encodedId.byteLength // ids plus length of ids
						+ arrayBuffer.byteLength,
			);

			resultBuffer.set(
				[
					encodedId.byteLength,
					...encodedId,
					...glyphValuesArray,
					...arrayBuffer,
				],
				0,
			);

			self.postMessage(resultBuffer.buffer);
		}
		break;
	}
	default: {
		break;
	}
	}
};

self.onerror = () => {
	self.postMessage(true);
};

/* eslint-enable no-restricted-globals */
