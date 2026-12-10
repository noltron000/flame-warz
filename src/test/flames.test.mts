import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import {engine} from 'express-handlebars'
import {mock} from 'node:test'
import {fileURLToPath} from 'node:url'
import {Bonfire} from '../models/bonfire.mts'
import {Ember} from '../models/ember.mts'
import {Flame} from '../models/flame.mts'
import {Pyro} from '../models/pyro.mts'
import {flames} from '../controllers/flames.mts'
import {loadFlameData} from '../controllers/utils/flameData.mts'

chai.use(chaiHttp)

const app = express()
app.set('views', fileURLToPath(new URL('../../src/views', import.meta.url)))
app.engine('.hbs', engine({extname: '.hbs', defaultLayout: 'main'}))
app.set('view engine', 'hbs')
app.use(express.urlencoded({extended: false}))
app.use((req, res, next) => {
	const auth = req.get('x-test-auth')
	req.pyro = auth === 'anonymous' ? null : {
		_id: auth === 'other' ? '507f1f77bcf86cd799439014' : '507f1f77bcf86cd799439011',
	}
	res.locals.authPyro = req.pyro
	next()
})
flames(app)

const createFlame = () => (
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
)

it('requires creation and initializes optional update timestamps for Flames, Bonfires, and Embers', async () => {
	const author = '507f1f77bcf86cd799439011'
	const flame = new Flame({title: 'A flame', body: 'A body', bonfire: 'test', author})
	const bonfire = new Bonfire({title: 'A bonfire', description: 'A description', author})
	const ember = new Ember({content: 'An ember', flame: author, author})

	await Promise.all([flame.validate(), bonfire.validate(), ember.validate()])

	chai.expect(Flame.schema.path('creation')?.options.required).to.equal(true)
	chai.expect(Flame.schema.path('updation')?.options.required).to.be.undefined
	chai.expect(Bonfire.schema.path('creation')?.options.required).to.equal(true)
	chai.expect(Bonfire.schema.path('updation')?.options.required).to.be.undefined
	chai.expect(Ember.schema.path('creation')?.options.required).to.equal(true)
	chai.expect(Ember.schema.path('updation')?.options.required).to.be.undefined
	for (const doc of [flame, bonfire, ember]) {
		chai.expect(doc.creation.getTime()).to.equal(doc.updation?.getTime())
	}
})

it('shows bonfire names in the flame index and handles missing bonfires', async () => {
	const bonfireId = '507f1f77bcf86cd799439011'
	const missingId = '507f1f77bcf86cd799439012'
	mock.method(Flame, 'find', () => ({
		populate: () => ({
			lean: async () => ([
				{_id: 'flame1', bonfire: bonfireId.toUpperCase(), jeers: ['a', 'b']},
				{_id: 'flame2', bonfire: missingId, jeers: []},
			]),
		}),
	}))
	mock.method(Bonfire, 'find', (filter: {_id: {$in: string[]}}) => ({
		lean: async () => (
			filter._id.$in.some((id) => (id.toLowerCase() === bonfireId))
				? [{_id: bonfireId, title: 'The bonfire'}]
				: []
		),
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

it('only includes a bonfire when both its id and title are present', async () => {
	const id = '507f1f77bcf86cd799439011'
	const untitledId = '507f1f77bcf86cd799439012'
	mock.method(Bonfire, 'find', () => ({
		lean: async () => ([
			{_id: id, title: 'The bonfire'},
			{_id: untitledId},
		]),
	}))

	const cards = await loadFlameData([
		{bonfire: id.toUpperCase()},
		{bonfire: untitledId},
		{bonfire: '507f1f77bcf86cd799439013'},
		{bonfire: ''},
	])
	chai.expect(cards[0].bonfire).to.deep.equal({id, title: 'The bonfire'})
	for (const card of cards.slice(1)) {
		chai.expect(card.bonfire).to.be.undefined
	}
})

describe('Flame detail', () => {
	it('returns 404 for invalid or missing flames', async () => {
		const find = mock.method(Flame, 'findById', () => ({
			populate() {
				return this
			},
			lean: async () => (null),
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

	it('renders an existing flame and its nested replies', async () => {
		const creation = new Date('2024-01-02T00:00:00.000Z')
		let updation = new Date('2024-01-03T00:00:00.000Z')
		mock.method(Flame, 'findById', () => ({
			populate() {
				return this
			},
			lean: async () => ({
				_id: '507f1f77bcf86cd799439012',
				title: 'Existing flame',
				body: 'Example',
				bonfire: '507f1f77bcf86cd799439011',
				creation,
				updation,
				author: {_id: '507f1f77bcf86cd799439011', pyroname: 'test'},
				embers: [
					{
						_id: 'ember1',
						content: 'Parent ember',
						author: {_id: '507f1f77bcf86cd799439013', pyroname: 'ember-author'},
						creation: new Date('2024-01-04T00:00:00.000Z'),
						updation: new Date('2024-01-05T00:00:00.000Z'),
						jeers: [],
						embers: [
							{
								_id: 'ember2',
								author: {_id: '507f1f77bcf86cd799439014', pyroname: 'nested-ember-author'},
								content: 'Nested reply',
								creation: new Date('2024-01-06T00:00:00.000Z'),
								updation: new Date('2024-01-06T00:00:00.000Z'),
								jeers: [],
								embers: [],
							},
						],
					},
				],
				jeers: [],
			}),
		}))
		mock.method(Bonfire, 'find', () => ({
			lean: async () => ([{_id: '507f1f77bcf86cd799439011', title: 'The bonfire'}]),
		}))
		const response = await request.execute(app).get('/flames/507f1f77bcf86cd799439012')
		chai.expect(response).to.have.status(200)
		chai.expect(response.text).to.include('Existing flame')
		chai.expect(response.text).to.include("href='/bonfires/507f1f77bcf86cd799439011'")
		chai.expect(response.text).to.include('/bonfires/The bonfire')
		chai.expect(response.text).to.include('Nested reply')
		chai.expect(response.text).to.include('Created')
		chai.expect(response.text).to.include('Jan 2, 2024')
		chai.expect(response.text).to.include('Updated')
		chai.expect(response.text).to.include('Jan 3, 2024')
		chai.expect(response.text).to.include('Jan 4, 2024')
		chai.expect(response.text).to.include('Jan 5, 2024')
		chai.expect(response.text).to.include('Jan 6, 2024')
		chai.expect(response.text).to.match(/\b1\s+Embers\b/)
		chai.expect(response.text).to.match(/\b0\s+Embers\b/)
		chai.expect(response.text).not.to.include('Updated Jan 6, 2024')
		chai.expect(response.text).to.include("href='/pyros/507f1f77bcf86cd799439013'")
		chai.expect(response.text).to.include("href='/pyros/507f1f77bcf86cd799439014'")
		chai.expect(response.text).not.to.include('Sign in to Reply')
		chai.expect(response.text).not.to.match(/<button[^>]*\bdisabled\b/)
		chai.expect(response.text).to.include('Spark an Ember')
		chai.expect(response.text).not.to.match(/<textarea[^>]*\bdisabled\b/)

		const anonymous = await request
			.execute(app)
			.get('/flames/507f1f77bcf86cd799439012')
			.set('x-test-auth', 'anonymous')
		chai.expect(anonymous).to.have.status(200)
		chai.expect(anonymous.text).to.include("href='/sign-in'>Sign in to Reply</a>")
		chai.expect(anonymous.text).to.match(/<button[^>]*\bdisabled\b/)
		chai.expect(anonymous.text).to.match(/<textarea[^>]*\bdisabled\b/)
		chai.expect(anonymous.text).not.to.include('Save')

		updation = creation
		const unchanged = await request.execute(app).get('/flames/507f1f77bcf86cd799439012')
		chai.expect(unchanged.text).not.to.include('Updated Jan 3, 2024')
	})
})

describe('Flame editing', () => {
	const id = '507f1f77bcf86cd799439012'
	const path = `/flames/${id}/edit`

	it('allows only the owner to edit a flame', async () => {
		mock.method(Flame, 'findById', () => ({
			lean: async () => ({
				_id: id, title: 'Original', body: 'Original body',
				bonfire: '507f1f77bcf86cd799439013',
				author: '507f1f77bcf86cd799439011',
			}),
		}))
		mock.method(Bonfire, 'find', () => ({
			lean: async () => ([{_id: '507f1f77bcf86cd799439013', title: 'Bonfire'}]),
		}))
		let fields: Record<string, unknown> = {}
		const update = mock.method(Flame, 'findOneAndUpdate', async (filter: Record<string, unknown>, update: Record<string, unknown>) => {
			chai.expect(filter).to.deep.equal({_id: id, author: '507f1f77bcf86cd799439011'})
			fields = update
			return {id}
		})
		const input = {title: 'Updated', body: 'Updated body', bonfire: '507f1f77bcf86cd799439013'}
		chai.expect(await request.execute(app).get(path).set('x-test-auth', 'other')).to.have.status(403)
		chai.expect(await request.execute(app).post(path).set('x-test-auth', 'other')
			.type('form').send(input)).to.have.status(403)
		chai.expect(update.mock.callCount()).to.equal(0)
		chai.expect(await request.execute(app).get(path)).to.have.status(200)
		const response = await request.execute(app).post(path).type('form').send({
			...input, author: '507f1f77bcf86cd799439014',
		}).redirects(0)
		chai.expect(response).to.redirectTo(`/flames/${id}`)
		chai.expect(fields).to.deep.equal({
			title: 'Updated', body: 'Updated body', bonfire: '507f1f77bcf86cd799439013',
		})
	})

	it('rejects unauthorized, invalid, and missing flame edits', async () => {
		for (const method of ['get', 'post'] as const) {
			const response = await request.execute(app)[method](path).set('x-test-auth', 'anonymous')
			chai.expect(response).to.have.status(401)
			chai.expect(await request.execute(app)[method]('/flames/invalid/edit')).to.have.status(404)
		}
		let existing: {author: string} | null = {author: '507f1f77bcf86cd799439011'}
		mock.method(Flame, 'findById', () => ({lean: async () => (existing)}))
		const invalid = await request.execute(app).post(path).type('form')
			.send({title: '', body: 'Body', bonfire: 'bonfire'})
		chai.expect(invalid).to.have.status(400)
		existing = null
		chai.expect(await request.execute(app).get(path)).to.have.status(404)
		const missing = await request.execute(app).post(path).type('form')
			.send({title: 'Title', body: 'Body', bonfire: 'bonfire'})
		chai.expect(missing).to.have.status(404)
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
			save: () => (Promise.resolve()),
		}
		mock.method(Pyro, 'findById', () => (Promise.resolve(pyro)))
		const response = await createFlame()
		chai.expect(response).to.have.status(302)
		chai.expect(pyro.flames).to.have.lengthOf(1)
		chai.expect(pyro.flames[0].title).to.equal('A flame')
		chai.expect(response.headers.location).to.equal('/flames/' + pyro.flames[0]._id)
	})
})
