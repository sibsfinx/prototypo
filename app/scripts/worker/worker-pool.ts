import _reduce from 'lodash/reduce';
import _find from 'lodash/find';
import LocalClient from '../stores/local-client.stores';

interface LocalDispatch {
	dispatchAction(path: string, payload?: unknown): void;
}

interface PoolAction {
	id?: string;
	type?: string;
	[key: string]: unknown;
}

interface PoolJob {
	action: PoolAction;
	callback: (result: unknown) => void;
}

interface PooledWorker {
	worker: Worker;
	working: boolean;
}

const RANDOM_ID_POOL_LENGTH = 10000;
const randomUuid: number[] = [];
let randomUuidIndex = 0;

for (let i = 0; i < RANDOM_ID_POOL_LENGTH; i++) {
	const uuid = Math.random() * 10000 + Math.random() * 100 + Math.random();

	randomUuid.push(uuid);
}

let localClient!: LocalDispatch;

window.addEventListener('fluxServer.setup', () => {
	localClient = LocalClient.instance();
});

function getRandomUuid(): number {
	return randomUuid[randomUuidIndex++ % randomUuid.length];
}

export default class WorkerPool {
	workerArray: PooledWorker[];

	jobCallback: Record<string, ((result: unknown) => void) | undefined>;

	jobQueue: Record<string, PoolJob | undefined>;

	fastJobQueue: unknown[];

	workerReady: Promise<void>;

	constructor(workerPoolSize = 1) {
		const numberOfWorker = Math.max(1, workerPoolSize || 1);
		let eachJobList = [];

		this.workerArray = [];
		this.jobCallback = {};
		this.jobQueue = {};
		this.fastJobQueue = [];
		this.workerReady = Promise.resolve();

		if (localClient) {
			localClient.dispatchAction('/store-value', {
				workers: Array(numberOfWorker).fill(false),
			});
		}

		for (let i = 0; i < numberOfWorker; i++) {
			const worker = new Worker(new URL('./worker.ts', import.meta.url), {
				type: 'module',
			});

			worker.addEventListener('error', (event) => {
				console.error(
					'Font worker error',
					event.message,
					event.filename,
					event.lineno,
				);
			});
			worker.addEventListener('messageerror', (event) => {
				console.error('Font worker messageerror', event);
			});

			this.workerArray.push({
				worker,
				working: false,
			});

			worker.addEventListener('message', (e) => {
				if (e.data instanceof ArrayBuffer) {
					const data = e.data;

					const idLengthView = new DataView(data, 0, 1);
					const idLength = idLengthView.getUint8(0);

					const idView = new DataView(data, 1, idLength);
					const idDecoder = new TextDecoder('utf-8');
					const id = idDecoder.decode(idView);

					const fontBuffer = data.slice(1 + idLength, data.byteLength);

					if (this.jobCallback[id]) {
						this.jobCallback[id](fontBuffer);
						this.jobCallback[id] = undefined;
					}
				} else if (
					e.data &&
					typeof e.data.id === 'string' &&
					e.data.id.indexOf('each') === 0
				) {
					if (eachJobList.length < numberOfWorker - 1) {
						eachJobList.push(1);
					} else {
						eachJobList = [];
						this.jobCallback[e.data.id]!(e.data);
						this.jobCallback[e.data.id] = undefined;
					}
				}

				this.workerArray[i].working = false;

				if (localClient) {
					localClient.dispatchAction('/store-value', {
						workers: this.workerArray.map((w) => w.working),
					});
				}

				if (!this.areWorkerBusy() && this.jobQueue) {
					const pipelineNames = Object.keys(this.jobQueue);

					for (let j = 0; j < pipelineNames.length; j++) {
						const jobToDo = this.jobQueue[pipelineNames[j]];

						delete this.jobQueue[pipelineNames[j]];
						this.doJob(jobToDo);
						break;
					}
				}
			});
		}
	}

	getFreeWorker(): PooledWorker | undefined {
		return _find(this.workerArray, (worker) => !worker.working);
	}

	areWorkerBusy(): boolean {
		return _reduce(
			this.workerArray,
			(acc, worker) => acc && worker.working,
			true,
		);
	}

	// jobs should be of this form
	// {
	//	action: {
	//		type: 'computeWhatever',
	//		data: data,
	//	},
	//	callback: Function,
	// }
	doJob(job: PoolJob | undefined, pipeline?: string): void {
		const time = window.performance.now();
		const uuid = getRandomUuid();

		if (this.areWorkerBusy()) {
			this.jobQueue[pipeline as string] = job;
		} else if (job) {
			const jobId = `${time}${uuid}`;

			job.action.id = jobId;
			this.jobCallback[jobId] = job.callback;

			const worker = this.getFreeWorker()!;

			worker.worker.postMessage(job.action);
			worker.working = true;
		}
	}

	eachJob(job: PoolJob): void {
		const time = window.performance.now();
		const uuid = getRandomUuid();

		for (let i = 0; i < this.workerArray.length; i++) {
			const jobId = `each-${time}-${uuid}`;

			job.action.id = jobId;

			this.jobCallback[jobId] = job.callback;

			this.workerArray[i].worker.postMessage(job.action);
			/* #if dev */
			localClient.dispatchAction('/store-value', {
				workers: this.workerArray.map((worker) => worker.working),
			});
			/* #end */
		}
	}
}
