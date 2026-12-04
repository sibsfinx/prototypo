export interface PlanPricing {
	price?: number;
	prefix: string;
	description: string;
	firstMonthPrice?: number;
	monthlyPrice?: number;
	annualPrice?: number;
}

export const freeConst: PlanPricing = {
	price: 0,
	prefix: 'free_monthly',
	description: 'Free subscription',
};

export const monthlyConst: PlanPricing = {
	price: 15,
	firstMonthPrice: 1,
	monthlyPrice: 15,
	annualPrice: 15 * 12,
	prefix: 'personal_monthly',
	description: 'Professional monthly subscription',
};

export const annualConst: PlanPricing = {
	monthlyPrice: 8.25,
	annualPrice: 99,
	prefix: 'personal_annual_99',
	description: 'Professional annual subscription',
};

export const agencyMonthlyConst: PlanPricing = {
	monthlyPrice: 22.5,
	annualPrice: 270,
	prefix: 'agency_monthly',
	description: 'Agency monthly subscription',
};

export const agencyAnnualConst: PlanPricing = {
	monthlyPrice: 12.5,
	annualPrice: 150,
	prefix: 'agency_annual',
	description: 'Agency annual subscription',
};

export const teamMonthlyConst: PlanPricing = {
	monthlyPrice: 59,
	annualPrice: 59 * 12,
	prefix: 'team_monthly',
	description: 'Team monthly subscription',
};

export const teamAnnualConst: PlanPricing = {
	monthlyPrice: 49.9,
	annualPrice: 599,
	prefix: 'team_annual',
	description: 'Team annual subscription',
};
