import 'dotenv/config'

const secret = process.env.SECRET

if (!secret || Buffer.byteLength(secret.trim(), 'utf8') < 32) {
	throw new Error('SECRET must be set to a random value of at least 32 bytes')
}

const jwtSecret = secret

export {jwtSecret}
