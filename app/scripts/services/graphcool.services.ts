import {ApolloClient} from 'react-apollo';
import type {ExecutionResult} from 'graphql';
import type {Request} from 'apollo-client/transport/networkInterface';

import {ensureLocalSession, executeLocalQuery} from './local-api';

ensureLocalSession();

const networkInterface = {
	query(request: Request): Promise<ExecutionResult> {
		try {
			const data = executeLocalQuery(
				request.query as Parameters<typeof executeLocalQuery>[0],
				(request.variables || {}) as Record<string, unknown>,
			);

			return Promise.resolve({data});
		}
		catch (error) {
			console.error('[local-api] GraphQL error', error);
			const recorded = error as {message?: string};
			return Promise.resolve({
				data: null,
				errors: [{message: recorded.message}],
			} as unknown as ExecutionResult);
		}
	},
};

const apolloClient = new ApolloClient({
	networkInterface,
	dataIdFromObject: (value: Object): string | null | undefined => {
		const record = value as {id?: string} | null;
		return record && record.id;
	},
	connectToDevTools: true,
});

export const tmpUpload = async (
	file: Blob | string,
	name = 'font',
): Promise<{id: string; url: string; name: string}> => ({
	id: `local-file-${Date.now()}`,
	url: typeof file === 'string' ? file : URL.createObjectURL(file),
	name,
});

export default apolloClient;
