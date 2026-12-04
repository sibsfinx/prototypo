declare const trackJs: {track(error: unknown): void};

import {gql} from 'react-apollo';

import apolloClient from './graphcool.services';

interface ValueParams {
	typeface?: string;
	variantId?: string;
	values?: unknown;
}

interface StoredValues {
	id?: string;
	values?: Record<string, unknown>;
}

interface ValuesApi {
	get(params: ValueParams): Promise<StoredValues | null | undefined> | undefined;
	save(params: ValueParams): boolean;
	deleteDb(): void;
}

function values(prefix: string): ValuesApi {
	return {
		get(params) {
			if (prefix === 'newfont' || params.variantId) {
				return apolloClient
					.query<any>({
						fetchPolicy: 'network-only',
						query: gql`
							query getValues($id: ID!) {
								Variant(id: $id) {
									id
									values
								}
							}
						`,
						variables: {id: params.variantId},
					})
					.then(({data}) => data.Variant as StoredValues | null)
					.catch((e) => {
						trackJs.track(e);
						return undefined;
					});
			}
			if (prefix === 'newapp') {
				return apolloClient
					.query<any>({
						fetchPolicy: 'cache-first',
						query: gql`
							query getUserId {
								user {
									id
									values: appValues
								}
							}
						`,
					})
					.then(({data}) => data.user as StoredValues | null)
					.catch((e) => {
						trackJs.track(e);
						return undefined;
					});
			}

			return undefined;
		},
		save(params) {
			if (prefix === 'newfont' && params.variantId) {
				apolloClient
					.mutate<any>({
						mutation: gql`
							mutation updateFontValues($id: ID!, $values: Json!) {
								updateVariant(id: $id, values: $values) {
									id
								}
							}
						`,
						variables: {
							id: params.variantId,
							values: params.values,
						},
					})
					.catch((e) => {
						trackJs.track(e);
						return undefined;
					});
			}
			if (prefix === 'newapp') {
				apolloClient
					.query<any>({
						fetchPolicy: 'cache-first',
						query: gql`
							query getUserId {
								user {
									id
								}
							}
						`,
					})
					.then(({data}) => {
						const user = data && data.user;

						if (!user) {
							return;
						}

						apolloClient
							.mutate<any>({
								mutation: gql`
									mutation updateAppValues($id: ID!, $values: Json!) {
										updateUser(id: $id, appValues: $values) {
											id
										}
									}
								`,
								variables: {
									id: user.id,
									values: JSON.parse(JSON.stringify(params.values)),
								},
							})
							.catch((e) => {
						trackJs.track(e);
						return undefined;
					});
					});
			}
			// if (location.hash.indexOf('#/replay') === -1 && HoodieApi.isLoggedIn()) {
			// 	return HoodieApi.instance.store.updateOrAdd(`${prefix}values`, `${params.typeface}`, {
			// 		values: params.values,
			// 	});
			// }
			return true;
		},
		deleteDb() {
			// console.log('deleteDb values', prefix, params);
			// return HoodieApi.instance.store.remove(`${prefix}values`, `${params.typeface}`);
		},
	};
}

export const AppValues = values('newapp');
export const FontValues = values('newfont');
