const chai = require('chai')
const chaiHttp = require('chai-http')
const express = require('express')
const path = require('path')
const SubFlame = require('../models/subflame')
const Flare = require('../models/flare')
const Ember = require('../models/ember')

chai.use(chaiHttp)

const app = express()
app.set('views', path.join(__dirname, '../views'))
app.engine(
	'.hbs',
	require('express-handlebars')({extname: '.hbs', defaultLayout: 'main'}),
)
app.set('view engine', 'hbs')
app.use(express.urlencoded({extended: false}))
app.use((req, res, next) => {
	req.pyro = req.get('x-test-auth') ? {_id: 'test-pyro'} : null
	res.locals.authPyro = req.pyro
	next()
})
require('../controllers/subflames')(app)
require('../controllers/flares')(app)
require('../controllers/embers')(app)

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
		SubFlame.findById = (id) => Promise.resolve(id === subflame.id ? subflame : null)
		SubFlame.find = () =>
			Promise.resolve([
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
			Promise.resolve([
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
		const form = await chai
			.request(app)
			.get('/f/subflame1/edit')
			.set('x-test-auth', 'yes')
		chai.expect(form).to.have.status(200)
		chai.expect(form.text).to.include('Original')
		const response = await chai
			.request(app)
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
		const page = await chai.request(app).get('/f/subflame1').set('x-test-auth', 'yes')
		chai.expect(page).to.have.status(200)
		chai.expect(page.text).to.include('A spark')
		chai.expect(page.text).to.include('/flares/flare1/jeers')
		chai.expect(page.text).to.include('/flares/new?subflame=subflame1')

		const form = await chai.request(app).get('/flares/new?subflame=subflame1')
		chai.expect(form).to.have.status(200)
		chai.expect(form.text).to.include("<option value='subflame1' selected>")
		const unknown = await chai.request(app).get('/flares/new?subflame=unknown')
		chai.expect(unknown.text).to.include("<option value='' selected disabled hidden>")
	})

	it('records jeers on flares and embers', async function () {
		for (const target of ['/flares/flare1/jeers', '/flares/flare1/embers/ember1/jeers']) {
			const denied = await chai.request(app).post(target)
			chai.expect(denied).to.have.status(401)
			const response = await chai
				.request(app)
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
