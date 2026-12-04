import vatrates from 'vatrates';

function getCurrency(country: string): 'EUR' | 'USD' {
	return country in vatrates ? 'EUR' : 'USD';
}

export default getCurrency;
