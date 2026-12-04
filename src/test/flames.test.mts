import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import {engine} from 'express-handlebars'
import {mock} from 'node:test'
import {fileURLToPath} from 'node:url'
import {Bonfire} from '../models/bonfire.mts'
import {Flame} from '../models/flame.mts'
import {Pyro} from '../models/pyro.mts'
import {flames} from '../controllers/flames.mts'

chai.use(chaiHttp)

const app = express()
app.set('views', fileURLToPath(new URL('../../src/views', import.meta.url)))
app.engine('.hbs', engine({extname: '.hbs', defaultLayout: 'main'}))
app.set('view engine', 'hbs')
app.use(express.urlencoded({extended: false}))
app.use((req, res, next) => {
	req.pyro = {_id: '507f1f77bcf86cd799439011'}
	res.locals.authPyro = req.pyro
	next()
})
flames(app)

const createFlame = () =>
	request
		.execute(app)
		.post('/flames/new')
		.type('form')
		.send({
			title: 'A flame',
			body: 'A body',
			bonfire: 'test',
		})
		.redirects(0)

it('shows bonfire names in the flame index and handles missing bonfires', async () => {
	const bonfireId = '507f1f77bcf86cd799439011'
	const missingId = '507f1f77bcf86cd799439012'
	mock.method(Flame, 'find', () => ({
		populate: () => ({
			lean: async () => [
				{_id: 'flame1', bonfire: bonfireId, jeers: ['a', 'b']},
				{_id: 'flame2', bonfire: missingId, jeers: []},
			],
		}),
	}))
	mock.method(Bonfire, 'find', (filter: {_id: {$in: string[]}}) => ({
		lean: async () =>
			filter._id.$in.includes(bonfireId) ? [{_id: bonfireId, title: 'The bonfire'}] : [],
	}))

	const response = await request.execute(app).get('/flames')
	chai.expect(response).to.have.status(200)
	chai.expect(response.text).to.include(`href='/bonfires/${bonfireId}'`)
	chai.expect(response.text).to.include('The bonfire')
	chai.expect(response.text).to.include('Bonfire unavailable')
	chai.expect(response.text).not.to.include(`href='/bonfires/${missingId}'`)
	chai.expect(response.text).to.match(/\b2\s+jeers\b/i)
	chai.expect(response.text).to.match(/\b0\s+jeers\b/i)
})

describe('Flame detail', () => {
	it('returns 404 for invalid or missing flames', async () => {
		const find = mock.method(Flame, 'findById', () => ({
			populate() {
				return this
			},
			lean: async () => null,
		}))
		const invalid = await request.execute(app).get('/flames/not-an-object-id')
		chai.expect(invalid).to.have.status(404)
		chai.expect(invalid.body.error).to.equal('flame not found')
		chai.expect(find.mock.callCount()).to.equal(0)

		const missing = await request.execute(app).get('/flames/507f1f77bcf86cd799439012')
		chai.expect(missing).to.have.status(404)
		chai.expect(missing.body.error).to.equal('flame not found')
		chai.expect(find.mock.callCount()).to.equal(1)
	})

	it('renders an existing flame', async () => {
		mock.method(Flame, 'findById', () => ({
			populate() {
				return this
			},
			lean: async () => ({
				_id: '507f1f77bcf86cd799439012',
				title: 'Existing flame',
				body: 'Example',
				bonfire: '507f1f77bcf86cd799439011',
				author: {pyroname: 'test'},
				embers: [
					{
						_id: 'ember1',
						jeers: [],
						embers: [{_id: 'ember2', jeers: [], embers: []}],
					},
				],
				jeers: [],
			}),
		}))
		mock.method(Bonfire, 'find', () => ({
			lean: async () => [{_id: '507f1f77bcf86cd799439011', title: 'The bonfire'}],
		}))
		const response = await request.execute(app).get('/flames/507f1f77bcf86cd799439012')
		chai.expect(response).to.have.status(200)
		chai.expect(response.text).to.include('Existing flame')
		chai.expect(response.text).to.include('/bonfires/The bonfire')
		chai
			.expect(response.text)
			.to.include("action='/flames/507f1f77bcf86cd799439012/embers'")
		for (const path of ['/jeers', '/embers/ember1/jeers', '/embers/ember2/jeers']) {
			chai.expect(response.text).to.include(`/flames/507f1f77bcf86cd799439012${path}`)
		}
	})
})

describe('Flame creation', () => {
	beforeEach(() => {
		mock.method(
			Flame.prototype,
			'save',
			async function (this: InstanceType<typeof Flame>) {
				return this
			},
		)
	})

	it('saves a flame and associates it with its Pyro', async () => {
		const pyro = {
			flames: [] as Array<InstanceType<typeof Flame>>,
			save: () => Promise.resolve(),
		}
		mock.method(Pyro, 'findById', () => Promise.resolve(pyro))
		const response = await createFlame()
		chai.expect(response).to.have.status(302)
		chai.expect(pyro.flames).to.have.lengthOf(1)
		chai.expect(pyro.flames[0].title).to.equal('A flame')
		chai.expect(response.headers.location).to.equal('/flames/' + pyro.flames[0]._id)
	})
})
