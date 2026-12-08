import {createHmac, randomBytes, timingSafeEqual} from 'node:crypto'
import type {RequestHandler} from 'express'
import {jwtSecret} from './env.mts'

const secureCookies = process.env.NODE_ENV === 'production'
const cookieName = secureCookies ? '__Host-csrfSession' : 'csrfSession'

const csrf: RequestHandler = (req, res, next) => {
	res.set('Cache-Control', 'no-store')
	let session = req.cookies[cookieName]
	const safe = ['GET', 'HEAD', 'OPTIONS'].includes(req.method)

	if (typeof session !== 'string' || !/^[a-f0-9]{64}$/.test(session)) {
		if (!safe) return res.status(403).send({error: 'invalid CSRF token'})
		session = randomBytes(32).toString('hex')
		res.cookie(cookieName, session, {
			httpOnly: true,
			sameSite: 'lax',
			secure: secureCookies,
			path: '/',
		})
	}

	const expected = createHmac('sha256', jwtSecret)
		.update('csrf:')
		.update(session)
		.update(':')
		.update(req.pyro ? req.cookies.nToken : '')
		.digest()

	res.locals.csrfToken = expected.toString('hex')

	if (!safe) {
		const token = req.body?._csrf
		if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
			return res.status(403).send({error: 'invalid CSRF token'})
		}
		if (!timingSafeEqual(Buffer.from(token, 'hex'), expected)) {
			return res.status(403).send({error: 'invalid CSRF token'})
		}
	}
	next()
}

export {csrf}
