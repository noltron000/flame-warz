import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import type {ErrorRequestHandler} from 'express'
import {engine} from 'express-handlebars'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import {randomBytes} from 'node:crypto'
import {mock} from 'node:test'
import {fileURLToPath} from 'node:url'
import server from '../server.mts'
import {Pyro} from '../models/pyro.mts'
import {auth} from '../controllers/auth.mts'
import {jwtSecret} from '../utils/env.mts'

chai.use(chaiHttp)

const createApp = () => {
	const app = express()
	app.use(express.json())
	auth(app)
	const errorHandler: ErrorRequestHandler = (err, req, res, next) => (
		res.status(500).send(err.message)
	)
	app.use(errorHandler)
	return app
}

describe('Pyro', () => {
	let indexError: Error | undefined
	let indexCalls: number

	beforeEach(() => {
		indexError = undefined
		indexCalls = 0
		mock.method(Pyro, 'createIndexes', async () => {
			indexCalls++
			if (indexError) throw indexError
		})
	})

	it('registers, signs out, and authenticates against MongoDB', async () => {
		const agent = request.agent(server)
		const pyroname = `test_${randomBytes(16).toString('hex')}`
		const id = new mongoose.Types.ObjectId()
		let created = false
		try {
			const signInPage = await agent.get('/sign-in')
			const anonymousToken = signInPage.text.match(/name='_csrf' value='([a-f0-9]{64})'/)?.[1]
			if (!anonymousToken) throw new Error('CSRF token missing from sign-in form')
			for (const credentials of [{pyroname}, {email: 'wrong@wrong.com'}]) {
				const unknown = await agent
					.post('/sign-in')
					.send({...credentials, password: 'nope', _csrf: anonymousToken})
				chai.expect(unknown).to.have.status(401)
			}
			const signUp = await agent
				.post('/sign-up')
				.send({
					_id: id.toString(),
					pyroname,
					email: 'email',
					password: 'password',
					password2: 'password',
					_csrf: anonymousToken,
				})
				.redirects(0)
			created = signUp.status === 302
			chai.expect(signUp).to.have.status(302)
			chai.expect(signUp.headers.location).to.equal('/')
			chai.expect(agent).to.have.cookie('nToken')
			const stored = await Pyro.findOne({pyroname}).select('+password')
			if (!stored || typeof stored.password !== 'string')
				throw new Error('Password was not saved')
			chai.expect(stored.password).not.to.equal('password')
			const hash = stored.password
			await stored.save()
			chai.expect(stored.password).to.equal(hash)
			const hidden = await Pyro.findById(id)
			if (!hidden) throw new Error('Pyro was not found')
			chai.expect(hidden.isSelected('password')).to.equal(false)
			hidden.flames.push(new mongoose.Types.ObjectId())
			await hidden.save()
			const home = await agent.get('/')
			const authenticatedToken = home.text.match(/name='_csrf' value='([a-f0-9]{64})'/)?.[1]
			if (!authenticatedToken) throw new Error('CSRF token missing from sign-out form')
			for (const password of ['wrong', undefined]) {
				const response = await agent
					.post('/sign-in')
					.send({pyroname, password, _csrf: authenticatedToken})
				chai.expect(response).to.have.status(401)
			}
			const getSignOut = await agent.get('/sign-out').redirects(0)
			chai.expect(getSignOut).to.have.status(404)
			chai.expect(agent).to.have.cookie('nToken')
			const signOut = await agent.post('/sign-out').send({_csrf: authenticatedToken}).redirects(0)
			chai.expect(signOut).to.have.status(302)
			chai.expect(agent).not.to.have.cookie('nToken')
			const newSignInPage = await agent.get('/sign-in')
			const newToken = newSignInPage.text.match(/name='_csrf' value='([a-f0-9]{64})'/)?.[1]
			if (!newToken) throw new Error('CSRF token missing from sign-in form')
			const signIn = await agent
				.post('/sign-in')
				.send({pyroname, password: 'password', _csrf: newToken})
				.redirects(0)
			chai.expect(signIn).to.have.status(302)
			chai.expect(signIn.headers.location).to.equal('/')
			chai.expect(agent).to.have.cookie('nToken')
			const token = signIn.headers['set-cookie'][0].split(';')[0].slice('nToken='.length)
			const payload = jwt.verify(token, jwtSecret)
			if (typeof payload !== 'object') throw new Error('Invalid session payload')
			chai.expect(payload._id).to.equal(stored?._id.toString())
		} finally {
			try {
				if (created) await Pyro.deleteOne({_id: id})
			} finally {
				agent.close()
			}
		}
	})

	it('rejects unauthenticated or invalid Pyro edits', async () => {
		const app = createApp()
		const signedIn = express()
		signedIn.use(express.json())
		signedIn.use((req, res, next) => {
			req.pyro = {_id: '507f1f77bcf86cd799439012'}
			next()
		})
		auth(signedIn)
		const id = '507f1f77bcf86cd799439012'
		const path = `/pyros/${id}/edit`
		const denied = await request.execute(app).post(path).send({pyroname: 'name', email: 'email'})
		chai.expect(denied).to.have.status(401)
		const invalid = await request.execute(signedIn).post(path).send({pyroname: '', email: 'email'})
		chai.expect(invalid).to.have.status(400)
		const badId = await request.execute(signedIn).get('/pyros/invalid/edit')
		chai.expect(badId).to.have.status(404)
	})

	it('allows only the owner to edit a Pyro', async () => {
		const id = '507f1f77bcf86cd799439012'
		const app = express()
		app.set('views', fileURLToPath(new URL('../../src/views', import.meta.url)))
		app.engine('.hbs', engine({extname: '.hbs', defaultLayout: 'main'}))
		app.set('view engine', 'hbs')
		app.use(express.json())
		app.use((req, res, next) => {
			req.pyro = {_id: req.get('x-test-auth') ?? ''}
			next()
		})
		auth(app)
		mock.method(Pyro, 'findById', () => ({
			lean: async () => ({_id: id, pyroname: 'Original', email: 'old@example.com'}),
		}))
		const update = mock.method(Pyro, 'findByIdAndUpdate', async () => ({id}))
		const path = `/pyros/${id}/edit`
		for (const method of ['get', 'post'] as const) {
			const denied = await request.execute(app)[method](path)
				.set('x-test-auth', '507f1f77bcf86cd799439011')
				.send({pyroname: 'Updated', email: 'new@example.com'})
			chai.expect(denied).to.have.status(403)
		}
		chai.expect(update.mock.callCount()).to.equal(0)
		chai.expect(await request.execute(app).get(path).set('x-test-auth', id)).to.have.status(200)
		const saved = await request.execute(app).post(path).set('x-test-auth', id.toUpperCase())
			.send({pyroname: 'Updated', email: 'new@example.com'}).redirects(0)
		chai.expect(saved).to.redirectTo(`/pyros/${id}`)
		chai.expect(update.mock.callCount()).to.equal(1)
	})

	it('rejects invalid sign-up passwords before database operations', async () => {
		const app = createApp()
		const save = mock.method(Pyro.prototype, 'save', async () => {
			throw new Error('save should not run')
		})
		const cases = [
			{password: undefined, password2: undefined, error: 'Password is required'},
			{password: null, password2: null, error: 'Password is required'},
			{password: '', password2: '', error: 'Password is required'},
			{password: 123, password2: 123, error: 'Password is required'},
			{password: ['password'], password2: ['password'], error: 'Password is required'},
			{password: 'password', password2: undefined, error: 'Passwords must match'},
			{password: 'password', password2: null, error: 'Passwords must match'},
			{password: 'password', password2: 'different', error: 'Passwords must match'},
		]
		const missingBody = await request.execute(app).post('/sign-up')
		chai.expect(missingBody).to.have.status(400)
		chai.expect(missingBody.body.error).to.equal('Password is required')
		for (const {password, password2, error} of cases) {
			const response = await request
				.execute(app)
				.post('/sign-up')
				.send({pyroname: 'test', email: 'test', password, password2})
			chai.expect(response).to.have.status(400)
			chai.expect(response.body.error).to.equal(error)
			chai.expect(response.headers['set-cookie']).to.be.undefined
		}
		chai.expect(save.mock.callCount()).to.equal(0)
		chai.expect(indexCalls).to.equal(0)
	})

	it('requires a password when validating a new Pyro', async () => {
		for (const password of [undefined, null, '']) {
			const pyro = new Pyro({pyroname: 'test', email: 'test', password})
			const [result] = await Promise.allSettled([pyro.validate()])
			if (
				result.status !== 'rejected' ||
				!(result.reason instanceof mongoose.Error.ValidationError)
			) {
				throw new Error('Expected password validation to fail')
			}
			chai.expect(result.reason.errors.password?.kind).to.equal('required')
		}
	})

	it('rejects duplicate pyronames without issuing a session', async () => {
		const app = createApp()
		mock.method(Pyro.prototype, 'save', async () => {
			throw new mongoose.mongo.MongoServerError({
				message: 'duplicate key',
				code: 11000,
				keyPattern: {pyroname: 1},
			})
		})
		const response = await request.execute(app).post('/sign-up').send({
			pyroname: 'test',
			email: 'test',
			password: 'password',
			password2: 'password',
		})
		chai.expect(response).to.have.status(409)
		chai.expect(response.body.error).to.equal('Pyroname is already in use')
		chai.expect(response.headers['set-cookie']).to.be.undefined
	})

	it('fails closed and retries when the unique index cannot be created', async () => {
		const app = createApp()
		indexError = new Error('index creation failed')
		mock.method(Pyro.prototype, 'save', async () => {
			throw new Error('save should not run')
		})
		const find = mock.method(Pyro, 'findOne', async () => (null))
		for (const path of ['/sign-up', '/sign-in']) {
			const response = await request
				.execute(app)
				.post(path)
				.send({pyroname: 'test', password: 'password', password2: 'password'})
			chai.expect(response).to.have.status(500)
			chai.expect(response.text).to.equal('index creation failed')
		}
		chai.expect(find.mock.callCount()).to.equal(0)
		indexError = undefined
		const retried = await request.execute(app).post('/sign-in').send({pyroname: 'test'})
		chai.expect(retried).to.have.status(401)
	})

	it('allows only one concurrent sign-up with the same pyroname', async () => {
		const name = `test_pyro_uniqueness_${randomBytes(16).toString('hex')}`
		await mongoose.connection.asPromise()
		await mongoose.connection.createCollection(name)
		try {
			const model = mongoose.connection.model(name, Pyro.schema, name)
			await model.createIndexes()
			const results = await Promise.allSettled([
				model.collection.insertOne({pyroname: 'same'}),
				model.collection.insertOne({pyroname: 'same'}),
			])
			chai
				.expect(results.filter((result) => (result.status === 'fulfilled')))
				.to.have.lengthOf(1)
			const rejected = results.find((result) => (result.status === 'rejected'))
			if (!rejected || rejected.status !== 'rejected')
				throw new Error('Expected a duplicate key')
			chai.expect(rejected.reason).to.be.instanceOf(mongoose.mongo.MongoServerError)
			chai.expect(rejected.reason.code).to.equal(11000)
			chai.expect(rejected.reason.keyPattern.pyroname).to.equal(1)
		} finally {
			await mongoose.connection.dropCollection(name)
			mongoose.connection.deleteModel(name)
		}
	})
})
