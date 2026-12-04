export function fail(message: string): never {
	throw new Error(message);
}

// Precondition function that checks if the given predicate is true.
// If not, it will throw an error.
export function checkArgument(predicate: unknown, message: string): void {
	if (!predicate) {
		fail(message);
	}
}
