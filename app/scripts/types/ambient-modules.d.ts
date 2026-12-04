declare module 'vatrates' {
	const rates: Record<string, unknown>;
	export default rates;
}

declare module 'query-string' {
	interface QueryStringApi {
		stringify(object: Record<string, unknown>): string;
	}

	const queryString: QueryStringApi;
	export default queryString;
}

declare module 'remutable' {
	interface PatchMutation {
		f?: Record<string, number>;
		t: Record<string, number>;
	}

	export class Patch {
		mutations: Record<string, PatchMutation>;

		static revert(patch: Patch): Patch;

		static fromJSON(json: string): Patch;

		static combine(patchA: Patch, patchB: Patch): Patch;
	}
}

declare module '*.scss';
declare module '*.css';
declare module '*.svg';
declare module '*.png';
declare module '*.svg?raw' {
	const content: string;
	export default content;
}

declare module 'lifespan' {
	const lifespan: any;
	export default lifespan;
}

declare module 'please-wait' {
	const pleaseWait: any;
	export default pleaseWait;
}

declare module 'react-scrollbar' {
	const Scrollbar: any;
	export default Scrollbar;
}

declare module 'react-addons-pure-render-mixin' {
	const mixin: {shouldComponentUpdate: (...args: any[]) => boolean};
	export default mixin;
}

declare module 'react-addons-css-transition-group' {
	const Group: any;
	export default Group;
}

declare module 'svg-inline-react' {
	const Inline: any;
	export default Inline;
}

declare module 'react-onclickoutside' {
	const hoc: any;
	export default hoc;
}

declare module 'tutorial-content' {
	const content: any;
	export default content;
}

declare module 'nexus-flux' {
	const flux: any;
	export default flux;
}

declare module 'react-dropzone' {
	const Dropzone: any;
	export default Dropzone;
}

declare module 'draft-js' {
	export const Editor: any;
	export const EditorState: any;
	export const RichUtils: any;
	export const ContentState: any;
	export const convertFromRaw: any;
	export const convertToRaw: any;
}

declare module 'escape-string-regexp' {
	const escapeStringRegexp: (value: string) => string;
	export default escapeStringRegexp;
}

declare module 'react-joyride' {
	const Joyride: any;
	export default Joyride;
}

declare module 'react-portal' {
	const Portal: any;
	export default Portal;
}

declare module 'react-transition-group' {
	export const CSSTransition: any;
	export const TransitionGroup: any;
}

declare module 'cleave.js' {
	const Cleave: any;
	export default Cleave;
}

declare module 'country-data' {
	export const countries: any;
	export const currencies: any;
}

declare module 'react-select' {
	const Select: any;
	export default Select;
}

declare module 'react-motion-flip' {
	const Flip: any;
	export default Flip;
}

declare module 'react-json-pretty' {
	const Pretty: any;
	export default Pretty;
}

declare module 'react-router' {
	export const Router: any;
	export const Route: any;
	export const IndexRoute: any;
	export const Link: any;
	export const browserHistory: any;
	export const hashHistory: any;
	export function withRouter(component: any): any;
}

declare module 'diff' {
	export function diffChars(a: string, b: string): any;
	export function diffWords(a: string, b: string): any;
}
