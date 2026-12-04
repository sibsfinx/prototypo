import _forOwn from 'lodash/forOwn';

import LocalClient from '../../stores/local-client.stores';

import FontPrecursor, {type FontJson} from '../precursor/FontPrecursor';

import WorkerPool from '../../worker/worker-pool';

import {fontToSfntTable, type SfntFontSource} from '../../opentype/font';

const MERGE_URL = process.env.MERGE
	? 'http://localhost:3000'
	: 'https://merge.prototypo.io/v1';
const GLYPHR_URL = 'http://www.glyphrstudio.com/online';

const oldFont: Record<string, FontFace> = {};
let localClient: {dispatchAction(path: string, payload: unknown): void} | undefined;
let mergeTimeoutRef: ReturnType<typeof setTimeout> | undefined;
let instance: FontMediator | undefined;

interface Typedata {
	name: string;
	json: FontJson;
}

interface GlyphMetrics {
	unicode: number;
	advanceWidth: number;
	spacingLeft: number;
	spacingRight: number;
	baseSpacingLeft: number;
	baseSpacingRight: number;
}

interface FontObjectResult {
	glyphValues: GlyphMetrics[];
	fontBuffer: ArrayBuffer;
}

interface FontName {
	family: string;
	style?: string;
}

declare global {
	interface Window {
		fontResult?: unknown;
		glyph?: unknown;
		glyphArray?: unknown;
	}
}

const getfsSelection = (weight: number, italic: boolean): number =>
	(weight > 500 ? 0b0000000000100000 : 0b0000000001000000)
	| (italic ? 0b0000000000000001 : 0b0000000000000000);

window.addEventListener('fluxServer.setup', () => {
	localClient = LocalClient.instance();
});

window.fontResult = undefined;
window.glyph = undefined;

function getUuid(email: string | undefined, familyName: string, styleName: string): string {
	const stringForId = `${new Date().getTime()}${familyName}${email}${styleName}`;
	let id = '';

	for (let i = 0; i < 16; i++) {
		if (i < stringForId.length) {
			id += ((stringForId.charCodeAt(i) * Math.random() * 32)
				.toFixed(0) as any)
				.toString(16)
				.padStart(2, '0');
		}
		else {
			id += ((Math.random() * 100)
				.toFixed(0) as any)
				.toString(16)
				.padStart(2, '0');
		}

		if (i === 3 || i === 5 || i === 7 || i === 9) {
			id += '-';
		}
	}

	return id;
}

function getComponentIdAndGlyphPerClass(typedata: Typedata): Record<string, Array<[string, unknown]>> {
	const fontComponentIdAndGlyphPerClass: Record<string, Array<[string, unknown]>> = {};

	Object.keys(typedata.json.glyphs).forEach((key) => {
		const glyph = typedata.json.glyphs[key];

		if (glyph.outline.component) {
			glyph.outline.component.forEach((component) => {
				if (component.class) {
					const componentClass = component.class as string;

					fontComponentIdAndGlyphPerClass[componentClass] = [
						...(fontComponentIdAndGlyphPerClass[componentClass] || []),
						[glyph.name, component.id],
					];
				}
			});
		}
	});

	return fontComponentIdAndGlyphPerClass;
}

async function mergeFont(
	url: string,
	action: string,
	params: unknown[],
	arrayBuffer: BodyInit,
	mime = 'otf',
): Promise<ArrayBuffer> {
	const response = await fetch([url, action, ...params].join('/'), {
		method: 'POST',
		headers: {'Content-Type': `application/${mime}`},
		body: arrayBuffer,
	});

	return response.arrayBuffer();
}

export default class FontMediator {
	declare initValues: Record<string, Record<string, unknown>>;

	declare glyphList: Record<string, FontJson['glyphs']>;

	declare fontMakers: Record<string, FontPrecursor>;

	declare componentIdAndGlyphPerClass: Record<string, Record<string, Array<[string, unknown]>>>;

	declare workersHaveTemplates: boolean;

	declare noCanvas: boolean;

	declare workerPool: WorkerPool;

	declare family?: string;

	declare style?: string;

	declare email?: string;

	declare template?: string;

	hydrateTypedatas(typedatas: Typedata[]): Record<string, Record<string, Array<[string, unknown]>>> {
		const initValues: Record<string, Record<string, unknown>> = {};
		const glyphList: Record<string, FontJson['glyphs']> = {};
		const fontMakers: Record<string, FontPrecursor> = {};
		const componentIdAndGlyphPerClass: Record<string, Record<string, Array<[string, unknown]>>> = {};

		(typedatas || []).forEach((typedata) => {
			if (!this.noCanvas && !process.env.LIBRARY) {
				fontMakers[typedata.name] = new FontPrecursor(typedata.json);
			}

			glyphList[typedata.name] = typedata.json.glyphs;
			componentIdAndGlyphPerClass[
				typedata.name
			] = getComponentIdAndGlyphPerClass(typedata);

			const values: Record<string, unknown> = {};

			typedata.json.controls.forEach((group) => {
				group.parameters.forEach((param) => {
					values[param.name] = param.init;
				});
			});

			initValues[typedata.name] = values;
		});

		this.initValues = initValues;
		this.glyphList = glyphList;
		this.fontMakers = fontMakers;
		this.componentIdAndGlyphPerClass = componentIdAndGlyphPerClass;

		return this.componentIdAndGlyphPerClass;
	}

	templateIsReady(template: string): boolean {
		return Boolean(this.fontMakers && this.fontMakers[template]);
	}

	static async init(
		typedatas: Typedata[] | undefined,
		workerPoolSize: number | undefined,
		noCanvas: boolean,
	): Promise<void> {
		instance = new FontMediator(workerPoolSize, noCanvas);

		if (!typedatas) {
			return undefined;
		}

		const hydrate = () => {
			try {
				const componentIdAndGlyphPerClass = instance!.hydrateTypedatas(
					typedatas,
				);

				if (!process.env.LIBRARY && localClient) {
					localClient.dispatchAction('/store-value-font', {
						componentIdAndGlyphPerClass,
					});
				}

				instance!.addTemplate(typedatas).catch((error) => {
					console.error('FontMediator.addTemplate failed', error);
				});
			}
			catch (error) {
				console.error('FontMediator hydrate failed', error);
			}
		};

		// Macrotask: React must paint the library before FontPrecursor work.
		setTimeout(hydrate, 0);
	}

	static instance(): FontMediator {
		if (!instance) {
			throw new Error('cannot return an instance before init');
		}

		return instance;
	}

	constructor(workerPoolSize: number | undefined, noCanvas = false) {
		this.workersHaveTemplates = false;
		this.noCanvas = noCanvas;
		this.workerPool = new WorkerPool(workerPoolSize || 1);
		this.initValues = {};
		this.glyphList = {};
		this.fontMakers = {};
		this.componentIdAndGlyphPerClass = {};
	}

	addTemplate(typedatas: Typedata[]): Promise<Record<string, Record<string, Array<[string, unknown]>>>> {
		const componentIdAndGlyphPerClass
			= this.componentIdAndGlyphPerClass
			&& Object.keys(this.componentIdAndGlyphPerClass).length
				? this.componentIdAndGlyphPerClass
				: this.hydrateTypedatas(typedatas);

		return new Promise((resolve) => {
			let settled = false;
			const finish = () => {
				if (settled) {
					return;
				}
				settled = true;
				resolve(componentIdAndGlyphPerClass);
			};

			const timeoutId = setTimeout(() => {
				console.warn(
					'Font workers did not acknowledge createFont; using main-thread precursors',
				);
				finish();
			}, 120000);

			this.workerPool.eachJob({
				action: {
					type: 'createFont',
					data: typedatas,
				},
				callback: () => {
					this.workersHaveTemplates = true;
					clearTimeout(timeoutId);
					finish();
				},
			});
		});
	}

	setupInfo({family, style, email, template}: {
		family?: string;
		style?: string;
		email?: string;
		template?: string;
	}): void {
		if (!instance) {
			throw new Error('cannot return an instance before init');
		}

		this.family = family || this.family;
		this.style = style || this.style;
		this.email = email || this.email;
		this.template = template || this.template;
	}

	reset(
		fontName: string,
		template: string,
		subset: unknown,
		glyphCanvasUnicode: number,
	) {
		return this.getFont(
			fontName,
			template,
			this.initValues[template],
			subset,
			glyphCanvasUnicode,
		);
	}

	reloadFont(fontName: string, json: FontJson): Promise<FontMediator> {
		return new Promise((resolve) => {
			this.workerPool.eachJob({
				action: {
					type: 'reloadFont',
					data: {
						name: fontName,
						json,
					},
				},
				callback: () => {
					this.fontMakers[fontName] = new FontPrecursor(json);
					resolve(this);
				},
			});
		});
	}

	addToFont(buffer: BufferSource, fontName: string): void {
		const fontFace = new FontFace(fontName, buffer);

		if (fontFace.status === 'error') {
			console.warn(`error in fontface ${fontName}`); // eslint-disable-line no-console
			return;
		}

		const fonts = document.fonts as FontFaceSet & {
			add(face: FontFace): void;
			delete(face: FontFace): void;
		};

		if (oldFont[fontName]) {
			fonts.delete(oldFont[fontName]);
		}

		fonts.add(fontFace);
		oldFont[fontName] = fontFace;
	}

	getFontFile(
		fontName: FontName,
		template: string,
		params: Record<string, unknown>,
		subset: unknown,
		designer: unknown,
		designerUrl: unknown,
		foundry: unknown,
		foundryUrl: unknown,
		weight: unknown,
		width: unknown,
		italic: unknown,
		merged = true,
	): Promise<ArrayBuffer> | undefined {
		if (!this.workerPool) {
			return undefined;
		}
		const familyName = fontName.family;
		const styleName = fontName.style || 'REGULAR';

		return new Promise((resolve) => {
			const job = {
				action: {
					type: 'constructFont',
					data: {
						name: template,
						familyName,
						styleName,
						params: {
							...params,
						},
						subset,
						forExport: true,
						designer,
						designerUrl,
						foundry,
						foundryUrl,
						weight,
						width,
						italic,
					},
				},
				callback: async (arrayBuffer: any) => {
					const id = getUuid(this.email, familyName, styleName);

					const mergedFont = await mergeFont(
						MERGE_URL,
						'fontfile',
						[id, familyName, styleName, true],
						arrayBuffer,
					);

					await mergeFont(
						MERGE_URL,
						'fontinfo',
						[id],
						JSON.stringify({
							template,
							family: familyName,
							style: styleName,
							date: new Date().getTime(),
							email: this.email,
							params,
						}),
						'json',
					);

					resolve(merged ? mergedFont : arrayBuffer);
				},
			};

			this.workerPool.doJob(job, fontName as unknown as string);
		});
	}

	async mergeFont(arrayBuffer: ArrayBuffer): Promise<ArrayBuffer> {
		if (!process.env.MERGE) {
			return arrayBuffer;
		}

		const buffer = await mergeFont(
			MERGE_URL,
			'mergefont',
			[this.email],
			arrayBuffer,
		);

		return buffer;
	}

	mergeFontWithoutTimeout(
		arrayBuffer: ArrayBuffer,
		_fontName: string | undefined = undefined,
	): Promise<ArrayBuffer> {
		return this.mergeFont(arrayBuffer);
	}

	mergeFontWithTimeout(
		arrayBuffer: ArrayBuffer,
		_fontName: string | undefined = undefined,
	): Promise<ArrayBuffer> {
		clearTimeout(mergeTimeoutRef);

		return new Promise((resolve) => {
			const timeout = setTimeout(() => {
				resolve(this.mergeFont(arrayBuffer));
			}, 300);

			mergeTimeoutRef = timeout;
		});
	}

	openInGlyphr(
		fontName: FontName,
		template: string,
		params: Record<string, unknown>,
		subset: unknown,
	): Promise<void> {
		return new Promise((resolve) => {
			this.getFontObject(
				fontName.family,
				fontName.style,
				template,
				params,
				subset,
			).then(({fontBuffer}) => {
				window.open(GLYPHR_URL);
				window.addEventListener(
					'message',
					(e) => {
						(e.source as Window).postMessage(fontBuffer, e.origin, [fontBuffer]);
						resolve();
					},
					{once: true},
				);
			});
		});
	}

	getFontObjectNoWorker(
		familyName: string,
		styleName = 'Regular',
		template: string,
		params: Record<string, unknown>,
		subset: Array<number | string>,
	): any {
		const constructedGlyph = this.fontMakers[template].constructFont(
			{
				...params,
			},
			subset,
		);

		const arrayBuffer = fontToSfntTable({
			...font,
			fontFamily: {en: e.data.data.familyName || 'Prototypo web font'},
			fontSubfamily: {en: e.data.data.styleName || 'Regular'},
			postScriptName: {},
			unitsPerEm: 1024,
			usWeightClass: weight,
			usWidthClass: width,
			manufacturer: foundry,
			manufacturerURL: foundryUrl,
			designer,
			designerURL: designerUrl,
			fsSelection: getfsSelection(e.data.data.weight, e.data.data.italic),
		});

		return arrayBuffer;
	}

	getFontObject(
		familyName: string,
		styleName = 'Regular',
		template: string,
		params: Record<string, unknown>,
		subset: unknown,
	): Promise<FontObjectResult> {
		if (!this.workerPool) {
			return false as unknown as Promise<FontObjectResult>;
		}

		return new Promise((resolve) => {
			const job = {
				action: {
					type: 'constructFont',
					data: {
						name: template,
						familyName,
						styleName,
						params: {
							...params,
						},
						subset,
					},
				},
				callback: (arrayBuffer: any) => {
					const glyphsListLengthView = new DataView(arrayBuffer, 0, 4);
					const glyphsListLength = glyphsListLengthView.getInt32(0, true);

					const glyphListArray = new Int32Array(
						arrayBuffer,
						4,
						glyphsListLength * 6, // each value is 32bits and there is 4
					);
					const glyphValues = [];

					for (let i = 0; i < glyphsListLength * 6; i += 6) {
						const unicode = glyphListArray[i];
						const advanceWidth = glyphListArray[i + 1];
						const spacingLeft = glyphListArray[i + 2];
						const baseSpacingLeft = glyphListArray[i + 3];
						const spacingRight = glyphListArray[i + 4];
						const baseSpacingRight = glyphListArray[i + 5];

						glyphValues.push({
							unicode,
							advanceWidth,
							spacingLeft,
							spacingRight,
							baseSpacingLeft,
							baseSpacingRight,
						});
					}
					const fontBuffer = arrayBuffer.slice(
						4 + glyphsListLength * 4 * 6,
						(arrayBuffer as ArrayBuffer & {length?: number}).length,
					);

					resolve({
						glyphValues,
						fontBuffer,
					});
				},
			};

			this.workerPool.doJob(job, familyName + styleName);
		});
	}

	getFont(
		fontName: string,
		template: string,
		params: Record<string, unknown>,
		subset: unknown,
		glyphCanvasUnicode?: number,
	): Promise<void> | undefined {
		if (!this.fontMakers || !this.fontMakers[template]) {
			return Promise.resolve();
		}

		if (glyphCanvasUnicode && !this.noCanvas) {
			try {
				const glyphForCanvas = this.fontMakers[template].constructFont(
					{
						...params,
					},
					[glyphCanvasUnicode],
				);

				[window.glyph] = glyphForCanvas.glyphs;
				localClient!.dispatchAction('/store-value-font', {
					glyph: Math.random(),
				});
			}
			catch (error) {
				console.error('FontMediator canvas constructFont failed', error);
			}
		}

		if (!this.workersHaveTemplates) {
			return Promise.resolve();
		}

		return this.getFontObject(fontName, 'Regular', template, params, subset)
			.then(({glyphValues, fontBuffer}) => {
				this.addToFont(fontBuffer, fontName);

				window.fontResult = {glyphs: glyphValues};
				localClient!.dispatchAction('/store-value-font', {
					font: Math.random(),
				});

				return this.mergeFontWithTimeout(fontBuffer, fontName);
			})
			.then((mergedBuffer) => {
				this.addToFont(mergedBuffer, fontName);
			});
	}

	getAllGlyphForCanvas(template: string, params: Record<string, unknown> = this.initValues[template]): void {
		const glyphArray: any[] = [];

		_forOwn(this.glyphList[template], (glyph) => {
			if (glyph.unicode && !this.noCanvas) {
				try {
					const constructedGlyph = this.fontMakers[template].constructFont(
						{
							...params,
						},
						[glyph.unicode],
					).glyphs[0];

					glyphArray.push(constructedGlyph);
				}
				catch (error) {
					glyphArray.push({error, unicode: glyph.unicode});
				}
			}
		});

		window.glyphArray = glyphArray;
		localClient!.dispatchAction('/store-value-font', {
			glyphArray: Math.random(),
		});
	}
}

// Free names in getFontObjectNoWorker. Declarations are erased, so the
// identifiers stay unresolved at runtime, matching the original function.
declare const font: SfntFontSource;
declare const e: {data: {data: {
	familyName?: string;
	styleName?: string;
	weight: number;
	italic: boolean;
}}};
declare const weight: number;
declare const width: string;
declare const foundry: string | undefined;
declare const foundryUrl: string | undefined;
declare const designer: string | undefined;
declare const designerUrl: string | undefined;
