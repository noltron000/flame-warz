import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import {engine} from 'express-handlebars'
import {fileURLToPath} from 'node:url'
import SubFlame from '../models/subflame.mjs'
import Flare from '../models/flare.mjs'
import Ember from '../models/ember.mjs'
import Pyro from '../models/pyro.mjs'
import bcrypt from 'bcryptjs'
import subflames from '../controllers/subflames.mjs'
import flares from '../controllers/flares.mjs'
import embers from '../controllers/embers.mjs'

chai.use(chaiHttp)

function query(value) {
	const result = Promise.resolve(value)
	result.lean = () => result
	result.populate = () => result
	return result
}

const app = express()
app.set('views', fileURLToPath(new URL('../views', import.meta.url)))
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

describe('upgraded Mongoose integration', function () {
	it('runs save hooks and preserves an unchanged Pyro password', async function () {
		const models = [Pyro, Flare, SubFlame]
		const originals = models.map((model) => ({
			insertOne: model.collection.insertOne,
			updateOne: model.collection.updateOne,
		}))
		for (const model of models) {
			model.collection.insertOne = async () => ({acknowledged: true})
			model.collection.updateOne = async () => ({acknowledged: true, matchedCount: 1})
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
			chai.expect(await bcrypt.compare('secret', pyro.password)).to.equal(true)
			const hash = pyro.password
			await pyro.save()
			chai.expect(pyro.password).to.equal(hash)
			for (const document of [pyro, subflame, flare]) {
				chai.expect(document.creation).to.be.instanceOf(Date)
				chai.expect(document.updation).to.be.instanceOf(Date)
			}
		} finally {
			models.forEach((model, index) => {
				model.collection.insertOne = originals[index].insertOne
				model.collection.updateOne = originals[index].updateOne
			})
		}
	})

	it('renders real query results as plain template data', async function () {
		const find = SubFlame.collection.find
		const id = new SubFlame()._id
		SubFlame.collection.find = () => ({
			toArray: async () => [{_id: id, title: 'Real SubFlame', synopsis: 'Example'}],
		})
		try {
			const response = await request.execute(app).get('/f')
			chai.expect(response).to.have.status(200)
			chai.expect(response.text).to.include('Real SubFlame')
			chai.expect(response.text).to.include('/f/' + id)
		} finally {
			SubFlame.collection.find = find
		}
	})

	it('keeps SubFlame links and edit forms usable with lean results', async function () {
		const findSubFlame = SubFlame.collection.findOne
		const findFlares = Flare.collection.find
		const id = new SubFlame()._id
		SubFlame.collection.findOne = async () => ({_id: id, title: 'Example', synopsis: 'Example'})
		Flare.collection.find = () => ({toArray: async () => []})
		try {
			const page = await request.execute(app).get('/f/' + id).set('x-test-auth', 'yes')
			chai.expect(page).to.have.status(200)
			chai.expect(page.text).to.include('/f/' + id + '/edit')
			chai.expect(page.text).to.include('/flares/new?subflame=' + id)
			const form = await request.execute(app).get('/f/' + id + '/edit').set('x-test-auth', 'yes')
			chai.expect(form).to.have.status(200)
			chai.expect(form.text).to.include("action='/f/" + id + "/edit'")
		} finally {
			SubFlame.collection.findOne = findSubFlame
			Flare.collection.find = findFlares
		}
	})

	it('autopopulates embers in lean Flare queries', async function () {
		const findFlare = Flare.collection.find
		const findEmber = Ember.collection.find
		const emberId = new Ember()._id
		Flare.collection.find = () => ({
			toArray: async () => [{_id: new Flare()._id, embers: [emberId]}],
		})
		Ember.collection.find = () => ({
			toArray: async () => [{_id: emberId, content: 'A spark', embers: []}],
		})
		try {
			const flares = await Flare.find({}).lean()
			chai.expect(flares[0].embers[0].content).to.equal('A spark')
		} finally {
			Flare.collection.find = findFlare
			Ember.collection.find = findEmber
		}
	})

	it('creates a SubFlame with promise-based saves', async function () {
		const save = SubFlame.prototype.save
		let saved
		SubFlame.prototype.save = function () {
			saved = this
			return Promise.resolve(this)
		}
		try {
			const response = await request
				.execute(app)
				.post('/f/new')
				.type('form')
				.send({title: 'New SubFlame', synopsis: 'Example'})
				.redirects(0)
			chai.expect(response).to.have.status(302)
			chai.expect(response.headers.location).to.equal('/f')
			chai.expect(saved.title).to.equal('New SubFlame')
		} finally {
			SubFlame.prototype.save = save
		}
	})

	it('passes SubFlame save failures to the error handler', async function () {
		const save = SubFlame.prototype.save
		const testApp = express()
		testApp.use(express.urlencoded({extended: false}))
		subflames(testApp)
		testApp.use((err, req, res, next) => res.status(500).send(err.message))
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

describe('consolidated FlameWarz features', function () {
	const original = {}
	let subflame
	let flare
	let ember

	before(function () {
		original.findSubFlame = SubFlame.findById
		original.findSubFlames = SubFlame.find
		original.updateSubFlame = SubFlame.findByIdAndUpdate
		original.findFlare = Flare.findById
		original.findFlares = Flare.find
		original.findEmber = Ember.findById
		SubFlame.findById = (id) => query(id === subflame.id ? subflame : null)
		SubFlame.find = () =>
			query([
				{_id: 'subflame1', title: 'Original'},
				{_id: 'subflame2', title: 'Another'},
			])
		SubFlame.findByIdAndUpdate = (id, fields) => {
			if (id !== subflame.id) return Promise.resolve(null)
			Object.assign(subflame, fields)
			return Promise.resolve(subflame)
		}
		Flare.findById = (id) => Promise.resolve(id === flare.id ? flare : null)
		Flare.find = () =>
			query([
				{
					_id: 'flare1',
					title: 'A flare',
					subflame: 'subflame1',
					jeers: [],
					embers: [{content: 'A spark'}],
				},
			])
		Ember.findById = (id) => Promise.resolve(id === ember.id ? ember : null)
	})

	beforeEach(function () {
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

	after(function () {
		SubFlame.findById = original.findSubFlame
		SubFlame.find = original.findSubFlames
		SubFlame.findByIdAndUpdate = original.updateSubFlame
		Flare.findById = original.findFlare
		Flare.find = original.findFlares
		Ember.findById = original.findEmber
	})

	it('edits the existing SubFlame resource', async function () {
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

	it('shows embers and keeps the selected SubFlame when making a flare', async function () {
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

	it('records jeers on flares and embers', async function () {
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

	it('renders jeers for flares and nested embers', async function () {
		const html = await new Promise((resolve, reject) => {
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
