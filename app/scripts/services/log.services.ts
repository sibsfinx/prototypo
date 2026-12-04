declare global {
	interface Window {
		ga?: (command: string, ...args: unknown[]) => void;
		Intercom?: (command: string, ...args: unknown[]) => void;
		opera?: string;
	}
}

interface LogFunction {
	(category: string, action: string, label?: string): void;
	ui(action: string, label?: string): void;
}

// log things using google analytics events
const Log = function (category: string, action: string, label?: string): void {
	if (!window.ga) {
		return;
	}

	window.ga('send', 'event', category, action, label);
} as LogFunction;

Log.ui = function (action: string, label?: string): void {
	Log('ui', action, label);
};

export default Log;
