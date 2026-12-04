import Toile from '../toile/toile';

declare const webkitRequestAnimationFrame: typeof requestAnimationFrame;

interface PerfItem {
	label: string;
	time: number;
}

let logPerfArray: PerfItem[] = [];
let canvas: HTMLCanvasElement | undefined;
let toile: Toile | undefined;

export function pushToPerf(item: PerfItem): number {
	return logPerfArray.push(item);
}

export function resetArray(): void {
	logPerfArray = [];
}

export function setupPerf(): void {
	canvas = document.createElement('canvas');
	canvas.style.cssText
		= 'background: transparent; position: fixed; width: 20%; height: 100%; margin-left: 80%;top: 0;';

	document.body.appendChild(canvas);

	toile = new Toile(canvas);

	const raf = requestAnimationFrame || webkitRequestAnimationFrame;
	const height = canvas.clientHeight;
	const perfToile = toile;

	perfToile.setCamera({x: 40, y: -40}, 1, -height);

	function rafFunc(): void {
		const width = canvas!.clientWidth;
		const viewHeight = canvas!.clientHeight;

		canvas!.width = width;
		canvas!.height = viewHeight;
		const hotItems = perfToile.getHotInteractiveItem();

		perfToile.clearCanvas(width, viewHeight);

		perfToile.drawPerf(logPerfArray, {x: 10, y: 10}, hotItems);
		raf(rafFunc);
	}

	rafFunc();
}
