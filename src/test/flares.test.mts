import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import {engine} from 'express-handlebars'
import {mock} from 'node:test'
import {fileURLToPath} from 'node:url'
import {Flare} from '../models/flare.mts'
import {Pyro} from '../models/pyro.mts'
import {flares} from '../controllers/flares.mts'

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
flares(app)

const createFlare = () =>
	request
		.execute(app)
		.post('/flares/new')
		.type('form')
		.send({title: 'A flare', synopsis: 'A synopsis', subflame: 'test'})
		.redirects(0)

describe('Flare detail', () => {
	it('returns 404 for invalid or missing flares', async () => {
		const find = mock.method(Flare, 'findById', () => ({
			populate() {
				return this
			},
			lean: async () => null,
		}))
		const invalid = await request.execute(app).get('/flares/not-an-object-id')
		chai.expect(invalid).to.have.status(404)
		chai.expect(invalid.body.error).to.equal('flare not found')
		chai.expect(find.mock.callCount()).to.equal(0)

		const missing = await request
			.execute(app)
			.get('/flares/507f1f77bcf86cd799439012')
		chai.expect(missing).to.have.status(404)
		chai.expect(missing.body.error).to.equal('flare not found')
		chai.expect(find.mock.callCount()).to.equal(1)
	})

	it('renders an existing flare', async () => {
		mock.method(Flare, 'findById', () => ({
			populate() {
				return this
			},
			lean: async () => ({
				_id: '507f1f77bcf86cd799439012',
				title: 'Existing flare',
				synopsis: 'Example',
				subflame: 'test',
				author: {pyroname: 'test'},
				embers: [{
					_id: 'ember1',
					jeers: [],
					embers: [{_id: 'ember2', jeers: [], embers: []}],
				}],
				jeers: [],
			}),
		}))
		const response = await request
			.execute(app)
			.get('/flares/507f1f77bcf86cd799439012')
		chai.expect(response).to.have.status(200)
		chai.expect(response.text).to.include('Existing flare')
		for (const path of ['/jeers', '/embers/ember1/jeers', '/embers/ember2/jeers']) {
			chai.expect(response.text).to.include(`/flares/507f1f77bcf86cd799439012${path}`)
		}
	})
})

describe('Flare creation', () => {
	beforeEach(() => {
		mock.method(Flare.prototype, 'save', async function (this: InstanceType<typeof Flare>) {
			return this
		})
	})

	it('saves a flare and associates it with its Pyro', async () => {
		const pyro = {
			flares: [] as Array<InstanceType<typeof Flare>>,
			save: () => Promise.resolve(),
		}
		mock.method(Pyro, 'findById', () => Promise.resolve(pyro))
		const response = await createFlare()
		chai.expect(response).to.have.status(302)
		chai.expect(pyro.flares).to.have.lengthOf(1)
		chai.expect(pyro.flares[0].title).to.equal('A flare')
		chai.expect(response.headers.location).to.equal('/flares/' + pyro.flares[0]._id)
	})
})
