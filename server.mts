import express from 'express'
import type {RequestHandler} from 'express'
import {engine} from 'express-handlebars'
import 'dotenv/config'
import jwt from 'jsonwebtoken'
import cookieParser from 'cookie-parser'
import type {AuthenticatedPyro} from './types/auth.mts'
import subflames from './controllers/subflames.mts'
import flares from './controllers/flares.mts'
import embers from './controllers/embers.mts'
import auth from './controllers/auth.mts'
import './data/flamewarz-db.mts'

const checkAuth: RequestHandler = (req, res, next) => {
	// console.log('Checking authentication:');
	// console.log(req.cookies);
	if (typeof req.cookies.nToken === 'undefined' || req.cookies.nToken === null) {
		req.pyro = null
	} else {
		const token = req.cookies.nToken
		const decodedToken = jwt.decode(token, {complete: true})
		const payload = decodedToken?.payload
		req.pyro =
			payload &&
			typeof payload === 'object' &&
			typeof payload._id === 'string'
				? (payload as AuthenticatedPyro)
				: null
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
app.use(express.static('static'))

// set up handlebars
app.engine('.hbs', engine({extname: '.hbs', defaultLayout: 'main'}))
app.set('view engine', 'hbs')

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
