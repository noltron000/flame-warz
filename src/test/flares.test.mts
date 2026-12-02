import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import type {ErrorRequestHandler} from 'express'
import {engine} from 'express-handlebars'
import {mock} from 'node:test'
import {fileURLToPath} from 'node:url'
import Flare from '../models/flare.mts'
import Pyro from '../models/pyro.mts'
import flares from '../controllers/flares.mts'

chai.use(chaiHttp)

const createApp = () => {
	const app = express()
	app.set('views', fileURLToPath(new URL('../../src/views', import.meta.url)))
	app.engine('.hbs', engine({extname: '.hbs', defaultLayout: 'main'}))
	app.set('view engine', 'hbs')
	app.use(express.urlencoded({extended: false}))
	app.use((req, res, next) => {
		req.pyro = {_id: '507f1f77bcf86cd799439011'}
		next()
	})

	flares(app)
	const errorHandler: ErrorRequestHandler = (err, req, res, next) =>
		res.status(500).send(err.message)
	app.use(errorHandler)
	return app
}

describe('Flare detail', () => {
	it('returns 404 for invalid or missing flares', async () => {
		const find = mock.method(Flare, 'findById', () => ({
			populate() {
				return this
			},
			lean: async () => null,
		}))
		try {
			const invalid = await request.execute(createApp()).get('/flares/not-an-object-id')
			chai.expect(invalid).to.have.status(404)
			chai.expect(invalid.body.error).to.equal('flare not found')
			chai.expect(find.mock.callCount()).to.equal(0)

			const missing = await request
				.execute(createApp())
				.get('/flares/507f1f77bcf86cd799439012')
			chai.expect(missing).to.have.status(404)
			chai.expect(missing.body.error).to.equal('flare not found')
			chai.expect(find.mock.callCount()).to.equal(1)
		} finally {
			find.mock.restore()
		}
	})

	it('renders an existing flare', async () => {
		const find = mock.method(Flare, 'findById', () => ({
			populate() {
				return this
			},
			lean: async () => ({
				_id: '507f1f77bcf86cd799439012',
				title: 'Existing flare',
				synopsis: 'Example',
				subflame: 'test',
				author: {pyroname: 'test'},
				embers: [],
				jeers: [],
			}),
		}))
		try {
			const response = await request
				.execute(createApp())
				.get('/flares/507f1f77bcf86cd799439012')
			chai.expect(response).to.have.status(200)
			chai.expect(response.text).to.include('Existing flare')
		} finally {
			find.mock.restore()
		}
	})

	it('passes database failures to the error handler', async () => {
		const find = mock.method(Flare, 'findById', () => ({
			populate() {
				return this
			},
			lean: async () => {
				throw new Error('lookup failed')
			},
		}))
		try {
			const response = await request
				.execute(createApp())
				.get('/flares/507f1f77bcf86cd799439012')
			chai.expect(response).to.have.status(500)
			chai.expect(response.text).to.equal('lookup failed')
		} finally {
			find.mock.restore()
		}
	})
})

describe('Flare creation', () => {
	it('saves a flare and associates it with its Pyro', async () => {
		const saveFlare = Flare.prototype.save
		const pyro = {
			flares: [] as Array<InstanceType<typeof Flare>>,
			save: () => Promise.resolve(),
		}
		const findPyro = mock.method(Pyro, 'findById', () => Promise.resolve(pyro))
		try {
			Flare.prototype.save = function () {
				return Promise.resolve(this)
			}
			const response = await request
				.execute(createApp())
				.post('/flares/new')
				.type('form')
				.send({title: 'A flare', synopsis: 'A synopsis', subflame: 'test'})
				.redirects(0)
			chai.expect(response).to.have.status(302)
			chai.expect(pyro.flares).to.have.lengthOf(1)
			chai.expect(pyro.flares[0].title).to.equal('A flare')
			chai.expect(response.headers.location).to.equal('/flares/' + pyro.flares[0]._id)
		} finally {
			Flare.prototype.save = saveFlare
			findPyro.mock.restore()
		}
	})

	it('reports a failed Pyro save instead of redirecting', async () => {
		const saveFlare = Flare.prototype.save
		const findPyro = mock.method(Pyro, 'findById', async () => ({
			flares: [],
			save: async () => {
				throw new Error('Pyro save failed')
			},
		}))
		try {
			Flare.prototype.save = async function () {
				return this
			}
			const response = await request
				.execute(createApp())
				.post('/flares/new')
				.type('form')
				.send({title: 'A flare', synopsis: 'A synopsis', subflame: 'test'})
			chai.expect(response).to.have.status(500)
			chai.expect(response.text).to.equal('Pyro save failed')
		} finally {
			Flare.prototype.save = saveFlare
			findPyro.mock.restore()
		}
	})
})
