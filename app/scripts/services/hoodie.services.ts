declare const trackJs: {
	addMetadata(key: string, value: string): void;
};

import queryString from 'query-string';
import {gql} from 'react-apollo';

import apolloClient from './graphcool.services';
import isProduction from '../helpers/is-production.helpers';
import LocalClient from '../stores/local-client.stores';

const AWS_URL = `https://${
	isProduction() ? '67phw2at83' : 'mnhdjpr7jc'
}.execute-api.eu-west-3.amazonaws.com/${isProduction() ? 'prod' : 'dev'}`;

interface LocalDispatch {
	dispatchAction(path: string, payload?: unknown): void;
}

interface HoodieInstance {
	email?: string;
	customerId?: string;
	subscriptionId?: string;
}

interface StripeUser {
	email?: string;
	stripe?: string | null;
}

interface FetchParams {
	headers?: Record<string, string>;
	payload?: unknown;
	method?: string;
}

interface ProfileDetails {
	lastName?: string;
	occupation?: string;
	phone?: string;
	skype?: string;
}

let localClient!: LocalDispatch;

window.addEventListener('fluxServer.setup', async () => {
	localClient = LocalClient.instance();
});

async function fetchAWS(
	endpoint: string,
	params: FetchParams = {},
): Promise<unknown> {
	const {headers = {}, payload, ...rest} = params;

	const response = await fetch(AWS_URL + endpoint, {
		headers: {
			'Content-Type': 'application/json',
			...headers,
		},
		body: JSON.stringify(payload),
		...rest,
	});

	const data = (await response.json()) as {message?: string; type?: string};

	if (response.ok) {
		return data;
	}

	const error = new Error(data.message) as Error & {type?: string};

	error.type = data.type;

	return Promise.reject(error);
}

const signUpAndLoginMutation = gql`
	mutation signUpAndLogin(
		$firstName: String!
		$email: String!
		$password: String!
		$lastName: String
		$occupation: String
		$phone: String
		$skype: String
	) {
		signupEmailUser(
			email: $email
			password: $password
			firstName: $firstName
			lastName: $lastName
			occupation: $occupation
			phone: $phone
			skype: $skype
		) {
			id
		}

		auth: authenticateEmailUser(email: $email, password: $password) {
			token
		}
	}
`;

export default class HoodieApi {
	static instance: HoodieInstance;

	static async setup(): Promise<void> {
		HoodieApi.instance = {};

		const response = await apolloClient.query<any>({
			fetchPolicy: 'network-only',
			query: gql`
				query setup {
					user {
						id
						email
						stripe
						manager {
							id
						}
					}
				}
			`,
		});

		if (!response.data.user) {
			window.localStorage.removeItem('graphcoolToken');
			throw new Error('Not authenticated yet');
		}

		trackJs.addMetadata('username', response.data.user.email);

		return setupStripe(setupHoodie(response.data.user));
	}

	static async createGraphCoolUser(
		email: string,
		password: string,
		firstName = 'there',
		lastName?: string,
	): Promise<void> {
		const response = await apolloClient.mutate<any>({
			mutation: signUpAndLoginMutation,
			variables: {
				email,
				password,
				lastName,
				firstName,
			},
		});

		window.localStorage.setItem(
			'graphcoolToken',
			response.data.signinUser.token,
		);
	}

	static async login(user: string, password: string): Promise<void> {
		const response = await apolloClient.mutate<any>({
			mutation: gql`
				mutation login($email: String!, $password: String!) {
					auth: authenticateEmailUser(email: $email, password: $password) {
						token
					}
				}
			`,
			variables: {
				email: user,
				password,
			},
		});

		window.localStorage.setItem('graphcoolToken', response.data.auth.token);

		return HoodieApi.setup();
	}

	static async logout(): Promise<void> {
		window.localStorage.removeItem('graphcoolToken');
		apolloClient.resetStore();
	}

	static async signUp(
		email: string,
		password: string,
		firstName: string,
		{lastName, occupation, phone, skype}: ProfileDetails,
	): Promise<void> {
		const response = await apolloClient.mutate<any>({
			mutation: signUpAndLoginMutation,
			variables: {
				email,
				password,
				firstName,
				lastName: lastName || undefined,
				occupation: occupation || undefined,
				phone: phone || undefined,
				skype: skype || undefined,
			},
		});

		window.localStorage.setItem('graphcoolToken', response.data.auth.token);
	}

	static isLoggedIn(): boolean {
		return !!window.localStorage.getItem('graphcoolToken');
	}

	static async askPasswordReset(email: string): Promise<unknown> {
		return fetchAWS(`/users/${email}/reset_password`, {
			method: 'PUT',
		});
	}

	static checkResetToken(id: string, resetToken: string): Promise<unknown> {
		return fetchAWS(`/users/${id}/reset_password?resetToken=${resetToken}`);
	}

	static resetPassword(
		email: string,
		resetToken: string,
		password: string,
	): Promise<unknown> {
		return fetchAWS(`/users/${email}/password`, {
			method: 'PUT',
			payload: {
				resetToken,
				password,
			},
		});
	}

	static updateCustomer(options: Record<string, unknown>): Promise<unknown> {
		const customerId = HoodieApi.instance.customerId;

		return fetchAWS(`/customers/${customerId}`, {
			method: 'PUT',
			payload: options,
		});
	}

	static validateCoupon({
		coupon,
		plan,
	}: {
		coupon: string;
		plan: string;
	}): Promise<unknown> {
		return fetchAWS(`/coupons/${coupon}?plan=${plan}`);
	}

	static updateSubscription(options: Record<string, unknown>): Promise<unknown> {
		const {subscriptionId} = HoodieApi.instance;

		if (!subscriptionId) {
			const customer = HoodieApi.instance.customerId;

			return fetchAWS('/subscriptions', {
				method: 'POST',
				payload: {customer, ...options},
			});
		}

		return fetchAWS(`/subscriptions/${subscriptionId}`, {
			method: 'PUT',
			payload: options,
		});
	}

	static getCustomerInfo(options?: Record<string, unknown>): Promise<unknown> {
		const customerId = HoodieApi.instance.customerId;

		return fetchAWS(`/customers/${customerId}`, {
			payload: options,
		});
	}

	static getUpcomingInvoice(options: Record<string, unknown>): Promise<unknown> {
		const query = queryString.stringify({
			...options,
			subscriptionId: HoodieApi.instance.subscriptionId,
			customer: HoodieApi.instance.customerId,
		});

		return fetchAWS(`/invoices/upcoming?${query}`);
	}

	static spendCredits(options: Record<string, unknown>): Promise<unknown> {
		const customerId = HoodieApi.instance.customerId;

		return fetchAWS(`/customers/${customerId}/credits`, {
			method: 'DELETE',
			payload: options,
		});
	}

	static getInvoiceList(): Promise<unknown> {
		const customerId = HoodieApi.instance.customerId;

		return fetchAWS(`/customers/${customerId}/invoices`);
	}

	static addManagedUser(userId: string, infos: unknown): Promise<unknown> {
		return fetchAWS(`/users/${userId}/children`, {
			method: 'POST',
			payload: infos,
		});
	}

	// TODO: replace this with permissions rules on graph.cool
	static removeManagedUser(userId: string, id: string): Promise<unknown> {
		return fetchAWS(`/users/${userId}/children/${id}`, {
			method: 'DELETE',
		});
	}

	// TODO: replace this lambda with permissions rules on graph.cool
	static acceptManager(userId: string, managerId: string): Promise<unknown> {
		return fetchAWS(`/users/${userId}/manager/${managerId}`, {
			method: 'PUT',
		});
	}

	// Can be used to remove the manager or decline invite
	// since it's not possible to have invite if we are already managed
	// TODO: replace this lambda with permissions rules on graph.cool
	static removeManager(userId: string): Promise<unknown> {
		return fetchAWS(`/users/${userId}/manager`, {
			method: 'DELETE',
		});
	}
}

function setupHoodie(data: StripeUser): StripeUser {
	HoodieApi.instance.email = data.email;

	if (window.Intercom) {
		window.Intercom('boot', {
			app_id: isProduction() ? 'mnph1bst' : 'desv6ocn',
			email: HoodieApi.instance.email,
			widget: {
				activator: '#intercom-button',
			},
		});
	}

	window.ga!('set', 'userId', HoodieApi.instance.email);
	return data;
}

async function setupStripe(data: StripeUser, time = 1000): Promise<void> {
	if (!data.stripe) {
		return;
	}

	if (data.stripe) {
		HoodieApi.instance.customerId = data.stripe;

		try {
			const customer = (await HoodieApi.getCustomerInfo()) as {
				subscriptions: {data: Array<{id: string}>};
			};
			const [subscription] = customer.subscriptions.data;

			if (subscription) {
				HoodieApi.instance.subscriptionId = subscription.id;
			}

			localClient.dispatchAction('/load-customer-data', customer);

			return;
		}
		catch (e) {
			/* don't need to catch anything, just next step */
		}
	}

	// if error we poll customerId
	setTimeout(async () => {
		// const newData = await HoodieApi.instance.account.fetch();
		const response = await apolloClient.query<any>({
			query: gql`
				query setupStripe {
					user {
						id
						stripe
					}
				}
			`,
		});

		setupStripe(response.data.user, 2 * time || 1000);
	}, time);
}
