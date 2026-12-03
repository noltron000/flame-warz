import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import {engine} from 'express-handlebars'
import {mock} from 'node:test'
import {fileURLToPath} from 'node:url'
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

		const missing = await request
			.execute(app)
			.get('/flames/507f1f77bcf86cd799439012')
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
				bonfire: 'test',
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
			.get('/flames/507f1f77bcf86cd799439012')
		chai.expect(response).to.have.status(200)
		chai.expect(response.text).to.include('Existing flame')
		for (const path of ['/jeers', '/embers/ember1/jeers', '/embers/ember2/jeers']) {
			chai.expect(response.text).to.include(`/flames/507f1f77bcf86cd799439012${path}`)
		}
	})
})

describe('Flame creation', () => {
	beforeEach(() => {
		mock.method(Flame.prototype, 'save', async function (this: InstanceType<typeof Flame>) {
			return this
		})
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
