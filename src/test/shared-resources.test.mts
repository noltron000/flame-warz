import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import type {ErrorRequestHandler} from 'express'
import {engine} from 'express-handlebars'
import {mock} from 'node:test'
import {fileURLToPath} from 'node:url'
import mongoose from 'mongoose'
import SubFlame from '../models/subflame.mts'
import Flare from '../models/flare.mts'
import Ember from '../models/ember.mts'
import Pyro from '../models/pyro.mts'
import bcrypt from 'bcryptjs'
import subflames from '../controllers/subflames.mts'
import flares from '../controllers/flares.mts'
import embers from '../controllers/embers.mts'

chai.use(chaiHttp)

const query = <T,>(value: T) => {
	const result = Promise.resolve(value)
	return Object.assign(result, {
		lean: () => result,
		populate: () => result,
	})
}

const errorHandler: ErrorRequestHandler = (err, req, res, next) =>
	res.status(500).send(err.message)

const app = express()
app.set('views', fileURLToPath(new URL('../../src/views', import.meta.url)))
app.engine(
	'.hbs',
	engine({extname: '.hbs', defaultLayout: 'main'}),
)
app.set('view engine', 'hbs')
app.use(express.urlencoded({extended: false}))
app.use((req, res, next) => {
	req.pyro = req.get('x-test-auth') ? {_id: 'test-pyro'} : null
	res.locals.authPyro = req.pyro
	next()
})
subflames(app)
flares(app)
embers(app)

describe('upgraded Mongoose integration', () => {
	it('runs save hooks and preserves an unchanged Pyro password', async () => {
		const models = [Pyro, Flare, SubFlame]
		const mocks = []
		for (const model of models) {
			mocks.push(
				mock.method(model.collection, 'insertOne', async () => ({acknowledged: true})),
				mock.method(model.collection, 'updateOne', async () => ({
					acknowledged: true,
					matchedCount: 1,
				})),
			)
		}
		try {
			const pyro = new Pyro({pyroname: 'test', email: 'test', password: 'secret'})
			const subflame = new SubFlame({title: 'test', synopsis: 'test'})
			const flare = new Flare({
				title: 'test',
				synopsis: 'test',
				subflame: 'test',
				author: pyro._id,
			})
			await Promise.all([pyro.save(), subflame.save(), flare.save()])
			if (typeof pyro.password !== 'string') throw new Error('Password was not saved')
			chai.expect(await bcrypt.compare('secret', pyro.password)).to.equal(true)
			const hash = pyro.password
			await pyro.save()
			chai.expect(pyro.password).to.equal(hash)
			for (const document of [pyro, subflame, flare]) {
				chai.expect(document.creation).to.be.instanceOf(Date)
				chai.expect(document.updation).to.be.instanceOf(Date)
			}
		} finally {
			mocks.forEach((method) => method.mock.restore())
		}
	})

	it('saves an existing Pyro when its password was not selected', async () => {
		const id = new mongoose.Types.ObjectId()
		const find = mock.method(Pyro.collection, 'findOne', async () => ({
			_id: id,
			pyroname: 'test',
			email: 'test',
			embers: [],
			flares: [],
		}))
		const update = mock.method(Pyro.collection, 'updateOne', async () => ({
			acknowledged: true,
			matchedCount: 1,
		}))
		const findEmbers = mock.method(Ember.collection, 'find', () => ({
			toArray: async () => [],
		}))
		try {
			const pyro = await Pyro.findById(id)
			if (!pyro) throw new Error('Pyro was not found')
			chai.expect(pyro.isSelected('password')).to.equal(false)
			pyro.flares.push(new mongoose.Types.ObjectId())
			await pyro.save()
			chai.expect(update.mock.callCount()).to.equal(1)
		} finally {
			find.mock.restore()
			update.mock.restore()
			findEmbers.mock.restore()
		}
	})

	it('renders real query results as plain template data', async () => {
		const id = new SubFlame()._id
		const find = mock.method(SubFlame.collection, 'find', () => ({
			toArray: async () => [{_id: id, title: 'Real SubFlame', synopsis: 'Example'}],
		}))
		try {
			const response = await request.execute(app).get('/f')
			chai.expect(response).to.have.status(200)
			chai.expect(response.text).to.include('Real SubFlame')
			chai.expect(response.text).to.include('/f/' + id)
		} finally {
			find.mock.restore()
		}
	})

	it('keeps SubFlame links and edit forms usable with lean results', async () => {
		const id = new SubFlame()._id
		const findSubFlame = mock.method(SubFlame.collection, 'findOne', async () => ({
			_id: id,
			title: 'Example',
			synopsis: 'Example',
		}))
		const findFlares = mock.method(Flare.collection, 'find', () => ({
			toArray: async () => [],
		}))
		try {
			const page = await request.execute(app).get('/f/' + id).set('x-test-auth', 'yes')
			chai.expect(page).to.have.status(200)
			chai.expect(page.text).to.include('/f/' + id + '/edit')
			chai.expect(page.text).to.include('/flares/new?subflame=' + id)
			const form = await request.execute(app).get('/f/' + id + '/edit').set('x-test-auth', 'yes')
			chai.expect(form).to.have.status(200)
			chai.expect(form.text).to.include("action='/f/" + id + "/edit'")
		} finally {
			findSubFlame.mock.restore()
			findFlares.mock.restore()
		}
	})

	it('autopopulates embers in lean Flare queries', async () => {
		const emberId = new Ember()._id
		const flareId = new Flare()._id
		const findFlare = mock.method(Flare.collection, 'find', () => ({
			toArray: async () => [{_id: flareId}],
		}))
		const findEmber = mock.method(Ember.collection, 'find', (filter: {parent?: unknown}) => ({
			toArray: async () =>
				filter.parent === null
					? [{_id: emberId, flare: flareId, parent: null, content: 'A spark'}]
					: [],
		}))
		try {
			const flares = await Flare.find({}).lean()
			const ember = flares[0].embers[0]
			if (!('content' in ember)) throw new Error('Ember was not populated')
			chai.expect(ember.content).to.equal('A spark')
		} finally {
			findFlare.mock.restore()
			findEmber.mock.restore()
		}
	})

	it('creates a SubFlame with promise-based saves', async () => {
		const save = SubFlame.prototype.save
		const saved: {document?: InstanceType<typeof SubFlame>} = {}
		SubFlame.prototype.save = function () {
			saved.document = this
			return Promise.resolve(this)
		}
		try {
			const response = await request
				.execute(app)
				.post('/f/new')
				.set('x-test-auth', 'yes')
				.type('form')
				.send({title: 'New SubFlame', synopsis: 'Example'})
				.redirects(0)
			chai.expect(response).to.have.status(302)
			chai.expect(response.headers.location).to.equal('/f')
			chai.expect(saved.document?.title).to.equal('New SubFlame')
		} finally {
			SubFlame.prototype.save = save
		}
	})

	it('passes SubFlame save failures to the error handler', async () => {
		const save = SubFlame.prototype.save
		const testApp = express()
		testApp.use(express.urlencoded({extended: false}))
		testApp.use((req, res, next) => {
			req.pyro = {_id: 'test-pyro'}
			next()
		})
		subflames(testApp)
		testApp.use(errorHandler)
		SubFlame.prototype.save = () => Promise.reject(new Error('save failed'))
		try {
			const response = await request.execute(testApp).post('/f/new').type('form').send({})
			chai.expect(response).to.have.status(500)
			chai.expect(response.text).to.equal('save failed')
		} finally {
			SubFlame.prototype.save = save
		}
	})
})

describe('consolidated FlameWarz features', () => {
	const mocks: Array<{mock: {restore(): void}}> = []
	let subflame: {_id: string; id: string; title: string; synopsis: string}
	let flare: {id: string; jeers: string[]; save(): Promise<unknown>}
	let ember: {id: string; jeers: string[]; save(): Promise<unknown>}

	before(() => {
		mocks.push(
			mock.method(SubFlame, 'findById', (id: string) =>
				query(id === subflame.id ? subflame : null),
			),
			mock.method(SubFlame, 'find', () =>
				query([
					{_id: 'subflame1', title: 'Original'},
					{_id: 'subflame2', title: 'Another'},
				]),
			),
			mock.method(
				SubFlame,
				'findByIdAndUpdate',
				(id: string, fields: Partial<typeof subflame>) => {
					if (id !== subflame.id) return Promise.resolve(null)
					Object.assign(subflame, fields)
					return Promise.resolve(subflame)
				},
			),
			mock.method(Flare, 'findById', (id: string) =>
				Promise.resolve(id === flare.id ? flare : null),
			),
			mock.method(Flare, 'find', () =>
				query([
					{
						_id: 'flare1',
						title: 'A flare',
						subflame: 'subflame1',
						jeers: [],
						embers: [{content: 'A spark'}],
					},
				]),
			),
			mock.method(Ember, 'findById', (id: string) =>
				Promise.resolve(id === ember.id ? ember : null),
			),
		)
	})

	beforeEach(() => {
		subflame = {
			_id: 'subflame1',
			id: 'subflame1',
			title: 'Original',
			synopsis: 'Description',
		}
		flare = {
			id: 'flare1',
			jeers: [],
			save() {
				return Promise.resolve(this)
			},
		}
		ember = {
			id: 'ember1',
			jeers: [],
			save() {
				return Promise.resolve(this)
			},
		}
	})

	after(() => {
		mocks.forEach((method) => method.mock.restore())
	})

	it('edits the existing SubFlame resource', async () => {
		const form = await request
			.execute(app)
			.get('/f/subflame1/edit')
			.set('x-test-auth', 'yes')
		chai.expect(form).to.have.status(200)
		chai.expect(form.text).to.include('Original')
		const response = await request
			.execute(app)
			.post('/f/subflame1/edit')
			.set('x-test-auth', 'yes')
			.type('form')
			.send({title: 'Updated', synopsis: 'Updated description'})
			.redirects(0)
		chai.expect(response).to.redirectTo('/f/subflame1')
		chai.expect(subflame.title).to.equal('Updated')
		chai.expect(subflame.synopsis).to.equal('Updated description')
	})

	it('shows embers and keeps the selected SubFlame when making a flare', async () => {
		const page = await request.execute(app).get('/f/subflame1').set('x-test-auth', 'yes')
		chai.expect(page).to.have.status(200)
		chai.expect(page.text).to.include('A spark')
		chai.expect(page.text).to.include('/flares/flare1/jeers')
		chai.expect(page.text).to.include('/flares/new?subflame=subflame1')

		const form = await request.execute(app).get('/flares/new?subflame=subflame1')
		chai.expect(form).to.have.status(200)
		chai.expect(form.text).to.include("<option value='subflame1' selected>")
		const unknown = await request.execute(app).get('/flares/new?subflame=unknown')
		chai.expect(unknown.text).to.include("<option value='' selected disabled hidden>")
	})

	it('records jeers on flares and embers', async () => {
		for (const target of ['/flares/flare1/jeers', '/flares/flare1/embers/ember1/jeers']) {
			const denied = await request.execute(app).post(target)
			chai.expect(denied).to.have.status(401)
			const response = await request
				.execute(app)
				.post(target)
				.set('x-test-auth', 'yes')
				.redirects(0)
			chai.expect(response).to.redirectTo('/flares/flare1')
		}
		chai.expect(flare.jeers).to.deep.equal(['test-pyro'])
		chai.expect(ember.jeers).to.deep.equal(['test-pyro'])
	})

	it('renders jeers for flares and nested embers', async () => {
		const html = await new Promise<string>((resolve, reject) => {
			app.render(
				'flares-show',
				{
					authPyro: true,
					flare: {
						_id: 'flare1',
						jeers: [],
						embers: [
							{
								_id: 'ember1',
								jeers: [],
								embers: [{_id: 'ember2', jeers: [], embers: []}],
							},
						],
					},
				},
				(err, output) => (err ? reject(err) : resolve(output)),
			)
		})
		chai.expect(html).to.include('/flares/flare1/jeers')
		chai.expect(html).to.include('/flares/flare1/embers/ember1/jeers')
		chai.expect(html).to.include('/flares/flare1/embers/ember2/jeers')
	})
})
