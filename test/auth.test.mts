import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import type {ErrorRequestHandler} from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import {randomBytes} from 'node:crypto'
import {mock} from 'node:test'
import server from '../server.mts'
import Ember from '../models/ember.mts'
import Pyro from '../models/pyro.mts'
import auth from '../controllers/auth.mts'
import {jwtSecret} from '../utilities/env.mts'

chai.use(chaiHttp)

const agent = request.agent(server)

describe('Pyro', () => {
	let indexError: Error | undefined
	let indexCalls: number
	let restoreIndexes: () => void

	beforeEach(() => {
		indexError = undefined
		indexCalls = 0
		const createIndexes = mock.method(Pyro, 'createIndexes', async () => {
			indexCalls++
			if (indexError) throw indexError
		})
		restoreIndexes = () => createIndexes.mock.restore()
	})
	afterEach(() => restoreIndexes())
	after(() => agent.close())

	// invalid login
	it('should not be able to login if they have not registered', async () => {
		const response = await agent
			.post('/login')
			.send({
				email: 'wrong@wrong.com',
				password: 'nope',
			})
		chai.expect(response).to.have.status(401)
	})

	// signup
	it('should be able to signup', async () => {
		await Pyro.findOneAndDelete({pyroname: 'testone'})
		const response = await agent
			.post('/signup')
			.send({pyroname: 'testone', password: 'password', password2: 'password', email: 'email'})
		chai.expect(response).to.have.status(200)
		chai.expect(agent).to.have.cookie('nToken')
	})

	it('should reject an incorrect password', async () => {
		const response = await agent
			.post('/login')
			.send({pyroname: 'testone', password: 'wrong'})
		chai.expect(response).to.have.status(401)
	})

	it('should reject a missing password', async () => {
		const response = await agent.post('/login').send({pyroname: 'testone'})
		chai.expect(response).to.have.status(401)
	})

	it('passes password comparison failures to the error handler', async () => {
		const app = express()
		app.use(express.json())
		auth(app)
		const errorHandler: ErrorRequestHandler = (err, req, res, next) =>
			res.status(500).send(err.message)
		app.use(errorHandler)
		const findPyro = mock.method(Pyro, 'findOne', async () => ({
			comparePassword: async () => {
				throw new Error('comparison failed')
			},
		}))
		try {
			const response = await request
				.execute(app)
				.post('/login')
				.send({pyroname: 'testone', password: 'password'})
			chai.expect(response).to.have.status(500)
			chai.expect(response.text).to.equal('comparison failed')
		} finally {
			findPyro.mock.restore()
		}
	})

	it('signs login sessions with the configured secret', async () => {
		const app = express()
		app.use(express.json())
		auth(app)
		const id = new mongoose.Types.ObjectId()
		const findPyro = mock.method(Pyro, 'findOne', async () => ({
			_id: id,
			pyroname: 'test',
			comparePassword: async () => true,
		}))
		try {
			const response = await request
				.execute(app)
				.post('/login')
				.send({pyroname: 'test', password: 'password'})
				.redirects(0)
			chai.expect(response).to.have.status(302)
			const cookie = response.headers['set-cookie'][0]
			const token = cookie.split(';')[0].slice('nToken='.length)
			const payload = jwt.verify(token, jwtSecret)
			if (typeof payload !== 'object') throw new Error('Invalid session payload')
			chai.expect(payload._id).to.equal(id.toString())
		} finally {
			findPyro.mock.restore()
		}
	})

	it('rejects invalid signup passwords before database operations', async () => {
		const app = express()
		app.use(express.json())
		auth(app)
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
		try {
			const missingBody = await request.execute(app).post('/signup')
			chai.expect(missingBody).to.have.status(400)
			chai.expect(missingBody.body.error).to.equal('Password is required')
			for (const {password, password2, error} of cases) {
				const response = await request
					.execute(app)
					.post('/signup')
					.send({pyroname: 'test', email: 'test', password, password2})
				chai.expect(response).to.have.status(400)
				chai.expect(response.body.error).to.equal(error)
				chai.expect(response.headers['set-cookie']).to.be.undefined
			}
			chai.expect(save.mock.callCount()).to.equal(0)
			chai.expect(indexCalls).to.equal(0)
		} finally {
			save.mock.restore()
		}
	})

	it('requires a password when validating a new Pyro', async () => {
		for (const password of [undefined, null, '']) {
			const pyro = new Pyro({pyroname: 'test', email: 'test', password})
			const [result] = await Promise.allSettled([pyro.validate()])
			if (result.status !== 'rejected' || !(result.reason instanceof mongoose.Error.ValidationError)) {
				throw new Error('Expected password validation to fail')
			}
			chai.expect(result.reason.errors.password?.kind).to.equal('required')
		}
	})

	it('authenticates a newly registered password', async () => {
		const app = express()
		app.use(express.json())
		auth(app)
		type StoredPyro = {
			_id: mongoose.Types.ObjectId
			pyroname: string
			email: string
			password: string
			embers: mongoose.Types.ObjectId[]
			flares: mongoose.Types.ObjectId[]
		}
		const stored: {document?: StoredPyro} = {}
		const insert = mock.method(Pyro.collection, 'insertOne', async (document: StoredPyro) => {
			stored.document = document
			return {acknowledged: true, insertedId: document._id}
		})
		const find = mock.method(Pyro.collection, 'findOne', async () => stored.document)
		const findEmbers = mock.method(Ember.collection, 'find', () => ({
			toArray: async () => [],
		}))
		try {
			const signup = await request
				.execute(app)
				.post('/signup')
				.send({pyroname: 'test', email: 'test', password: 'password', password2: 'password'})
				.redirects(0)
			chai.expect(signup).to.have.status(302)
			chai.expect(stored.document?.password).not.to.equal('password')

			const incorrect = await request
				.execute(app)
				.post('/login')
				.send({pyroname: 'test', password: 'incorrect'})
			chai.expect(incorrect).to.have.status(401)
			const login = await request
				.execute(app)
				.post('/login')
				.send({pyroname: 'test', password: 'password'})
				.redirects(0)
			chai.expect(login).to.have.status(302)
			chai.expect(login.headers['set-cookie'][0]).to.include('nToken=')
		} finally {
			insert.mock.restore()
			find.mock.restore()
			findEmbers.mock.restore()
		}
	})

	it('creates a session for a new pyroname', async () => {
		const app = express()
		app.use(express.json())
		auth(app)
		const save = mock.method(Pyro.prototype, 'save', async function (this: InstanceType<typeof Pyro>) {
			return this
		})
		try {
			const response = await request
				.execute(app)
				.post('/signup')
				.send({pyroname: 'new', email: 'test', password: 'password', password2: 'password'})
				.redirects(0)
			chai.expect(response).to.have.status(302)
			chai.expect(response.headers['set-cookie'][0]).to.include('nToken=')
		} finally {
			save.mock.restore()
		}
	})

	it('rejects duplicate pyronames without issuing a session', async () => {
		const app = express()
		app.use(express.json())
		auth(app)
		const save = mock.method(Pyro.prototype, 'save', async () => {
			throw new mongoose.mongo.MongoServerError({
				message: 'duplicate key',
				code: 11000,
				keyPattern: {pyroname: 1},
			})
		})
		try {
			const response = await request
				.execute(app)
				.post('/signup')
				.send({pyroname: 'test', email: 'test', password: 'password', password2: 'password'})
			chai.expect(response).to.have.status(409)
			chai.expect(response.body.error).to.equal('Pyroname is already in use')
			chai.expect(response.headers['set-cookie']).to.be.undefined
		} finally {
			save.mock.restore()
		}
	})

	it('fails closed when the unique index cannot be created', async () => {
		const app = express()
		app.use(express.json())
		auth(app)
		const errorHandler: ErrorRequestHandler = (err, req, res, next) =>
			res.status(500).send(err.message)
		app.use(errorHandler)
		indexError = new Error('index creation failed')
		const save = mock.method(Pyro.prototype, 'save', async () => {
			throw new Error('save should not run')
		})

		const find = mock.method(Pyro, 'findOne', async () => {
			throw new Error('lookup should not run')
		})
		try {
			for (const path of ['/signup', '/login']) {
				const response = await request
					.execute(app)
					.post(path)
					.send({pyroname: 'test', password: 'password', password2: 'password'})
				chai.expect(response).to.have.status(500)
				chai.expect(response.text).to.equal('index creation failed')
			}
		} finally {
			save.mock.restore()
			find.mock.restore()
		}
	})

	it('retries index creation after a failure', async () => {
		const app = express()
		app.use(express.json())
		auth(app)
		const errorHandler: ErrorRequestHandler = (err, req, res, next) =>
			res.status(500).send(err.message)
		app.use(errorHandler)
		indexError = new Error('index creation failed')
		const find = mock.method(Pyro, 'findOne', async () => null)
		try {
			const failed = await request.execute(app).post('/login').send({pyroname: 'test'})
			chai.expect(failed).to.have.status(500)
			indexError = undefined
			const retried = await request.execute(app).post('/login').send({pyroname: 'test'})
			chai.expect(retried).to.have.status(401)
		} finally {
			find.mock.restore()
		}
	})

	// logout
	it('should be able to logout', async () => {
		const response = await agent.get('/logout')
		chai.expect(response).to.have.status(200)
		chai.expect(agent).not.to.have.cookie('nToken')
	})

	describe('Pyro username index', () => {
		const withCollection = async (
			run: (collection: typeof Pyro.collection, createIndexes: () => Promise<void>) => Promise<void>,
		) => {
			const name = `test_pyro_uniqueness_${randomBytes(16).toString('hex')}`
			await mongoose.connection.asPromise()
			await mongoose.connection.createCollection(name)
			try {
				const model = mongoose.connection.model(name, Pyro.schema, name)
				await run(model.collection, () => model.createIndexes())
			} finally {
				await mongoose.connection.dropCollection(name)
				mongoose.connection.deleteModel(name)
			}
		}

		it('allows only one concurrent signup with the same pyroname', async () => {
			await withCollection(async (collection, createIndexes) => {
				await createIndexes()
				const results = await Promise.allSettled([
					collection.insertOne({pyroname: 'same'}),
					collection.insertOne({pyroname: 'same'}),
				])
				chai.expect(results.filter((result) => result.status === 'fulfilled')).to.have.lengthOf(1)
				const rejected = results.find((result) => result.status === 'rejected')
				if (!rejected || rejected.status !== 'rejected') throw new Error('Expected a duplicate key')
				chai.expect(rejected.reason).to.be.instanceOf(mongoose.mongo.MongoServerError)
				chai.expect(rejected.reason.code).to.equal(11000)
				chai.expect(rejected.reason.keyPattern.pyroname).to.equal(1)
			})
		})

		it('reports existing duplicates instead of creating an incomplete index', async () => {
			await withCollection(async (collection, createIndexes) => {
				await collection.insertMany([{pyroname: 'same'}, {pyroname: 'same'}])
				const [result] = await Promise.allSettled([createIndexes()])
				chai.expect(result.status).to.equal('rejected')
				if (result.status !== 'rejected') throw new Error('Expected index creation to fail')
				chai.expect(result.reason).to.be.instanceOf(mongoose.mongo.MongoServerError)
				chai.expect(result.reason.code).to.equal(11000)
			})
		})
	})

	// login
	it('should be able to login', async () => {
		const response = await agent
			.post('/login')
			.send({pyroname: 'testone', password: 'password'})
		chai.expect(response).to.have.status(200)
		chai.expect(agent).to.have.cookie('nToken')
	})
})
