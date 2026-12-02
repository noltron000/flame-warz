export default function getJwtSecret(): string {
	const secret = process.env.SECRET;
	if (!secret) {
		throw new Error('The SECRET environment variable is required.');
	}
	return secret;
}
