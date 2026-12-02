import express from 'express'
import type {RequestHandler} from 'express'
import {engine} from 'express-handlebars'
import jwt from 'jsonwebtoken'
import cookieParser from 'cookie-parser'
import {join} from 'node:path'
import {subflames} from './controllers/subflames.mts'
import {flares} from './controllers/flares.mts'
import {embers} from './controllers/embers.mts'
import {auth} from './controllers/auth.mts'
import {jwtSecret} from './utils/env.mts'
import './utils/flamewarz-db.mts'

const checkAuth: RequestHandler = (req, res, next) => {
	// console.log('Checking authentication:');
	// console.log(req.cookies);
	if (typeof req.cookies.nToken === 'undefined' || req.cookies.nToken === null) {
		req.pyro = null
	} else {
		try {
			const payload = jwt.verify(req.cookies.nToken, jwtSecret, {algorithms: ['HS256']})
			req.pyro =
				typeof payload === 'object' && payload !== null && typeof payload._id === 'string'
					? {...payload, _id: payload._id}
					: null
		} catch (error) {
			if (!(error instanceof jwt.JsonWebTokenError)) return next(error)
			req.pyro = null
			res.clearCookie('nToken')
		}
	}
	res.locals.authPyro = req.pyro
	next()
}

const forceNoAuth: RequestHandler = (req, res, next) => {
	if (res.locals.authPyro) {
		return res.status(401).send({error: 'access denied'}) // UNAUTHORIZED
	} else {
		next()
	}
}

const forceAuth: RequestHandler = (req, res, next) => {
	if (!res.locals.authPyro) {
		return res.status(401).send({error: 'access denied'}) // UNAUTHORIZED
	} else {
		next()
	}
}

const app = express()
const port = 3000

/* all middleware must appear after express(); is initialized. */

// serve static or public folder
app.use(express.static(join('src', 'static')))

// set up handlebars
app.engine('.hbs', engine({extname: '.hbs', defaultLayout: 'main'}))
app.set('view engine', 'hbs')
app.set('views', join('src', 'views'))

// use body parser
app.use(express.json())
app.use(
	express.urlencoded({
		extended: false,
	}),
)

// use cookie parser for JWTs etc
app.use(cookieParser())

// // use method override - with POST having ?_method=DELETE or ?_method=PUT
// app.use(methodOverride('_method'));

// use checkAuth custom middleware
app.use(checkAuth)
app.get(['/login', '/signup'], forceNoAuth)
app.get(['/f/new', '/flares/new', '/flares/:flareId/embers'], forceAuth)

subflames(app)
flares(app)
embers(app)
auth(app)

// setting up basic routes
app.get('/', (req, res) => {
	res.render('home.hbs')
})

if (import.meta.main) {
	app.listen(port, () => {
		console.log(`Example app listening on http://localhost:${port}/ !`)
	})
}

export default app
