import {Patch} from 'remutable';

interface UndoHead {
	from: number;
	to: number;
	eventList: Record<number, {patch: string; store: string} | undefined>;
}

interface UndoRemutable {
	apply(patch: Patch): void;
	head: {toJS(): unknown};
}

interface StoreEvents {
	onDelete(cb: () => void): void;
}

interface StoreHandle {
	onUpdate(cb: (payload: {head: {toJS(): UndoHead}}) => void): StoreEvents;
}

interface UndoClient {
	getStore(name: string, lifespan: unknown): StoreHandle;
	dispatchAction(path: string, payload?: Record<string, unknown>): void;
}

type Criteria = number | ((newValue: number, oldValue: number) => boolean);

const registerToUndoStack = function (
	remut: UndoRemutable,
	storeName: string,
	client: UndoClient,
	lifespan: unknown,
	cb: (head: unknown) => void = () => {},
): void {
	client
		.getStore('/prototypoStore', lifespan)
		.onUpdate(({head}) => {
			const jsHead = head.toJS();
			let patch: Patch | undefined;
			let backLog: {patch: string; store: string} | undefined;

			if (jsHead.from > jsHead.to) {
				backLog = jsHead.eventList[jsHead.from];
				patch = Patch.revert(Patch.fromJSON(backLog!.patch));
			}
			else if (jsHead.from < jsHead.to) {
				backLog = jsHead.eventList[jsHead.to];
				patch = Patch.fromJSON(backLog!.patch);
			}
			if (backLog && backLog.store === storeName) {
				remut.apply(patch!);
				cb(remut.head.toJS());
			}
		})
		.onDelete(() => {});
};

// Allow to setup granularity for undo stack
class BatchUpdate {
	storeName: string;

	propName: string;

	client: UndoClient;

	criteria: (newValue: number, oldValue: number) => boolean;

	labelGenerator: (prop: string) => string;

	patch: Patch | undefined;

	constructor(
		remut: UndoRemutable,
		storeName: string,
		propName: string,
		client: UndoClient,
		lifespan: unknown,
		labelGenerator: (prop: string) => string,
		cb: (head: unknown) => void,
		criteria: Criteria = () => false,
	) {
		registerToUndoStack(remut, storeName, client, lifespan, cb);

		this.storeName = storeName;
		this.propName = propName;
		this.client = client;
		this.criteria
			= typeof criteria === 'number'
				? (newValue, oldValue) => Math.abs(newValue - oldValue) > criteria
				: criteria;

		this.labelGenerator = labelGenerator;
	}

	update(patch: Patch, prop: string): void {
		let newPatch = patch;

		if (this.patch) {
			newPatch = Patch.combine(this.patch, patch);
		}

		if (
			patch.mutations
			&& patch.mutations[this.propName]
			&& patch.mutations[this.propName].f
			&& this.criteria(
				patch.mutations[this.propName].t[prop],
				patch.mutations[this.propName].f![prop],
			)
		) {
			this.client.dispatchAction('/store-action', {
				store: this.storeName,
				newPatch,
			});
			this.patch = undefined;
		}
		else {
			this.patch = newPatch;
		}
	}

	forceUpdate(patch: Patch, prop: string): void {
		let newPatch = patch;

		if (this.patch) {
			newPatch = Patch.combine(this.patch, patch);
		}

		this.client.dispatchAction('/store-action', {
			store: this.storeName,
			patch: newPatch,
			label: this.labelGenerator(prop),
		});
		this.patch = undefined;
	}
}

export {registerToUndoStack, BatchUpdate};
