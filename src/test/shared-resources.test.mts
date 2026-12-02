import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import {engine} from 'express-handlebars'
import {mock} from 'node:test'
import {fileURLToPath} from 'node:url'
import {SubFlame} from '../models/subflame.mts'
import {Flare} from '../models/flare.mts'
import {Ember} from '../models/ember.mts'
import {subflames} from '../controllers/subflames.mts'
import {flares} from '../controllers/flares.mts'
import {embers} from '../controllers/embers.mts'

chai.use(chaiHttp)

const query = <T,>(value: T) => {
	const result = Promise.resolve(value)
	return Object.assign(result, {
		lean: () => result,
		populate: () => result,
	})
}

const app = express()
app.set('views', fileURLToPath(new URL('../../src/views', import.meta.url)))
app.engine('.hbs', engine({extname: '.hbs', defaultLayout: 'main'}))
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

describe('consolidated FlameWarz features', () => {
	let subflame: {_id: string; id: string; title: string; synopsis: string}
	let flare: {id: string; jeers: string[]; save(): Promise<unknown>}
	let ember: {id: string; jeers: string[]; save(): Promise<unknown>}

	beforeEach(() => {
		mock.method(SubFlame, 'findById', () => query(subflame))
		mock.method(SubFlame, 'find', () =>
			query([
				{_id: 'subflame1', title: 'Original'},
				{_id: 'subflame2', title: 'Another'},
			]),
		)
		mock.method(SubFlame, 'findByIdAndUpdate', (id: string, fields: Partial<typeof subflame>) => {
			Object.assign(subflame, fields)
			return Promise.resolve(subflame)
		})
		mock.method(Flare, 'findById', async () => flare)
		mock.method(Flare, 'find', () =>
			query([{
				_id: 'flare1',
				title: 'A flare',
				subflame: 'subflame1',
				jeers: [],
				embers: [{content: 'A spark'}],
			}]),
		)
		mock.method(Ember, 'findById', async () => ember)
	})

	beforeEach(() => {
		subflame = {
			_id: 'subflame1',
			id: 'subflame1',
			title: 'Original',
			synopsis: 'Description',
		}
		flare = {id: 'flare1', jeers: [], async save() { return this }}
		ember = {id: 'ember1', jeers: [], async save() { return this }}
	})

	it('edits the existing SubFlame resource', async () => {
		const index = await request.execute(app).get('/f')
		chai.expect(index.text).to.include('/f/subflame1')
		const page = await request.execute(app).get('/f/subflame1').set('x-test-auth', 'yes')
		chai.expect(page.text).to.include('A spark')
		const newFlare = await request.execute(app).get('/flares/new?subflame=subflame1')
		chai.expect(newFlare.text).to.include("<option value='subflame1' selected>")
		const form = await request.execute(app).get('/f/subflame1/edit').set('x-test-auth', 'yes')
		chai.expect(form.text).to.include("action='/f/subflame1/edit'")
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

})
