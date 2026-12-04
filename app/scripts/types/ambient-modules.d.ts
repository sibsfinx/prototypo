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

declare module 'react' {
	function createElement(
		type: unknown,
		props?: unknown,
		...children: unknown[]
	): JSX.Element;

	const React: {createElement: typeof createElement};
	export default React;
}

declare module '*.scss';
declare module '*.css';

declare namespace JSX {
	interface Element {
		type: unknown;
		props: unknown;
		key: string | null;
	}

	interface IntrinsicElements {
		[elemName: string]: any;
	}
}
