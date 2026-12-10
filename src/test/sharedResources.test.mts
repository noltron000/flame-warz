import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import {engine} from 'express-handlebars'
import {mock} from 'node:test'
import {fileURLToPath} from 'node:url'
import {Bonfire} from '../models/bonfire.mts'
import {Flame} from '../models/flame.mts'
import {Ember} from '../models/ember.mts'
import {bonfires} from '../controllers/bonfires.mts'
import {flames} from '../controllers/flames.mts'
import {embers} from '../controllers/embers.mts'

chai.use(chaiHttp)

const query = <T,>(value: T) => {
	const result = Promise.resolve(value)
	return Object.assign(result, {
		lean: () => (result),
		populate: () => (result),
	})
}

const app = express()
app.set('views', fileURLToPath(new URL('../../src/views', import.meta.url)))
app.engine('.hbs', engine({extname: '.hbs', defaultLayout: 'main'}))
app.set('view engine', 'hbs')
app.use(express.urlencoded({extended: false}))
app.use((req, res, next) => {
	const auth = req.get('x-test-auth')
	req.pyro = auth
		? {_id: auth === 'bonfire-owner' ? '507f1f77bcf86cd799439011' : 'test-pyro'}
		: null
	res.locals.authPyro = req.pyro
	next()
})
bonfires(app)
flames(app)
embers(app)

describe('consolidated Flame Warz features', () => {
	let bonfire: {
		_id: string
		id: string
		title: string
		description: string
		author: {_id: string; pyroname: string}
		creation: Date
		updation: Date
	}
	beforeEach(() => {
		mock.method(Bonfire, 'findById', (_id: string, fields?: string) => (
			query(fields ? {...bonfire, author: bonfire.author._id} : bonfire)
		))
		mock.method(Bonfire, 'find', () => (
			query([
				{_id: 'bonfire1', title: 'Original'},
				{_id: 'bonfire2', title: 'Another'},
			])
		),
		)
		mock.method(Bonfire, 'aggregate', async () => ([
			{
				_id: 'bonfire1',
				title: 'Original',
				description: 'Description',
				creation: new Date('2024-01-02T00:00:00.000Z'),
				author: {_id: '507f1f77bcf86cd799439011', pyroname: 'test-pyro'},
				flames: [{_id: 'flame1', title: 'A flame'}],
				flameCount: 4,
			},
			{
				_id: 'bonfire2',
				title: 'Another',
				description: 'Empty',
				creation: new Date('2024-01-03T00:00:00.000Z'),
				author: {_id: '507f1f77bcf86cd799439011', pyroname: 'test-pyro'},
				flames: [],
				flameCount: 0,
			},
		]))
		mock.method(
			Bonfire,
			'findOneAndUpdate',
			(filter: {_id: string; author: string}, fields: Partial<typeof bonfire>) => {
				chai.expect(filter).to.deep.equal({_id: 'bonfire1', author: bonfire.author._id})
				Object.assign(bonfire, fields)
				return Promise.resolve(bonfire)
			},
		)
		mock.method(Flame, 'find', () => (
			query([
				{
					_id: 'flame1',
					title: 'A flame',
					bonfire: 'bonfire1',
					author: {_id: '507f1f77bcf86cd799439011', pyroname: 'test-pyro'},
					jeers: [],
					embers: [{content: 'A spark'}],
				},
			])),
		)
	})

	beforeEach(() => {
		bonfire = {
			_id: 'bonfire1',
			id: 'bonfire1',
			title: 'Original',
			description: 'Description',
			author: {_id: '507f1f77bcf86cd799439011', pyroname: 'bonfire-author'},
			creation: new Date('2024-01-02T00:00:00.000Z'),
			updation: new Date('2024-01-03T00:00:00.000Z'),
		}
	})

	it('edits the existing Bonfire resource', async () => {
		const index = await request.execute(app).get('/bonfires')
		chai.expect(index.text).to.include('/bonfires/bonfire1')
		const page = await request
			.execute(app)
			.get('/bonfires/bonfire1')
			.set('x-test-auth', 'yes')
		chai.expect(page.text).to.include('A spark')
		chai.expect(page.text).to.include('/pyros/507f1f77bcf86cd799439011')
		chai.expect(page.text).to.include('/pyros/bonfire-author')
		chai.expect(page.text).to.include('1 Flames')
		chai.expect(page.text).to.include('Jan 2, 2024')
		chai.expect(page.text).to.include('Jan 3, 2024')
		chai.expect(page.text).to.include('Description')
		const form = await request
			.execute(app)
			.get('/bonfires/bonfire1/edit')
			.set('x-test-auth', 'bonfire-owner')
		chai.expect(form.text).to.include("action='/bonfires/bonfire1/edit'")
		chai.expect(form.text).to.include('Original')
		const response = await request
			.execute(app)
			.post('/bonfires/bonfire1/edit')
			.set('x-test-auth', 'bonfire-owner')
			.type('form')
			.send({title: 'Updated', description: 'Updated description'})
			.redirects(0)
		chai.expect(response).to.redirectTo('/bonfires/bonfire1')
		chai.expect(bonfire.title).to.equal('Updated')
		chai.expect(bonfire.description).to.equal('Updated description')
	})

	it('rejects Bonfire edits by non-owners', async () => {
		const path = '/bonfires/bonfire1/edit'
		chai.expect(await request.execute(app).get(path).set('x-test-auth', 'yes')).to.have.status(403)
		const response = await request.execute(app).post(path).set('x-test-auth', 'yes')
			.type('form').send({title: 'Updated', description: 'Updated'})
		chai.expect(response).to.have.status(403)
		chai.expect(bonfire.title).to.equal('Original')
	})

	it('shows each bonfire description and its recent flame links', async () => {
		const response = await request.execute(app).get('/bonfires')
		chai.expect(response).to.have.status(200)
		chai.expect(response.text).to.include("href='/bonfires/bonfire1'")
		chai
			.expect(response.text.match(/href='\/pyros\/507f1f77bcf86cd799439011'/g))
			.to.have.lengthOf(2)
		chai.expect(response.text).to.include('Jan 2, 2024')
		chai.expect(response.text).to.include('Description')
		chai
			.expect(response.text)
			.to.match(/<a\b[^>]*href='\/flames\/flame1'[^>]*>\s*A flame\s*<\/a>/)
		chai.expect(response.text).to.include('4 Flames')
		chai.expect(response.text).to.include('0 Flames')
		chai.expect(response.text).to.include('No flames yet.')
	})

	it('records the creator when creating a Bonfire', async () => {
		chai.expect(Bonfire.schema.path('author')?.options.required).to.equal(true)
		let savedAuthor: unknown
		mock.method(
			Bonfire.prototype,
			'save',
			async function (this: InstanceType<typeof Bonfire>) {
				savedAuthor = this.author
				return this
			},
		)
		const response = await request
			.execute(app)
			.post('/bonfires/new')
			.set('x-test-auth', 'bonfire-owner')
			.type('form')
			.send({title: 'Owned', description: 'Created by a Pyro'})
			.redirects(0)
		chai.expect(response).to.redirectTo('/bonfires')
		chai.expect(String(savedAuthor)).to.equal('507f1f77bcf86cd799439011')
	})

	it('links from a bonfire to a preselected flame creation form', async () => {
		const signedIn = await request
			.execute(app)
			.get('/bonfires/bonfire1')
			.set('x-test-auth', 'yes')
		const flameUrl = signedIn.text.match(/href='(\/flames\/new\?bonfire=[^']+)'/)?.[1]
		chai.expect(flameUrl).to.equal('/flames/new?bonfire=bonfire1')
		if (!flameUrl) throw new Error('Missing flame creation link')
		const form = await request.execute(app).get(flameUrl).set('x-test-auth', 'yes')
		chai.expect(form.text).to.match(/<option\s+value='bonfire1'\s+selected\s*>/)
	})

	it('adds one jeer per Pyro to the matching flame or ember', async () => {
		const flameId = '507f1f77bcf86cd799439012'
		const emberId = '507f1f77bcf86cd799439013'
		const flameUpdate = mock.method(Flame, 'findOneAndUpdate', async () => ({
			id: flameId,
		}))
		const emberUpdate = mock.method(Ember, 'findOneAndUpdate', async () => ({
			id: emberId,
		}))
		for (const target of [
			`/flames/${flameId}/jeers`,
			`/flames/${flameId}/embers/${emberId}/jeers`,
		]) {
			const denied = await request.execute(app).post(target)
			chai.expect(denied).to.have.status(401)
			const response = await request
				.execute(app)
				.post(target)
				.set('x-test-auth', 'yes')
				.redirects(0)
			chai.expect(response).to.have.status(204)
		}
		const update = {$addToSet: {jeers: 'test-pyro'}}
		chai
			.expect(flameUpdate.mock.calls[0].arguments)
			.to.deep.equal([{_id: flameId}, update, {timestamps: false, returnDocument: 'before'}])
		chai
			.expect(emberUpdate.mock.calls[0].arguments)
			.to.deep.equal([{_id: emberId, flame: flameId}, update, {timestamps: false, returnDocument: 'before'}])
		for (const target of [
			'/flames/not-an-id/jeers',
			`/flames/${flameId}/embers/not-an-id/jeers`,
		]) {
			const response = await request.execute(app).post(target).set('x-test-auth', 'yes')
			chai.expect(response).to.have.status(404)
		}
		chai.expect(flameUpdate.mock.callCount()).to.equal(1)
		chai.expect(emberUpdate.mock.callCount()).to.equal(1)
	})

	it('reports whether a jeer was newly added', async () => {
		const flameId = '507f1f77bcf86cd799439012'
		const emberId = '507f1f77bcf86cd799439013'
		const addJeer = (jeers: string[]) => {
			const previous = [...jeers]
			if (!jeers.includes('test-pyro')) jeers.push('test-pyro')
			return {jeers: previous}
		}
		const flameJeers: string[] = []
		const emberJeers: string[] = []
		mock.method(Flame, 'findOneAndUpdate', async () => (addJeer(flameJeers)))
		mock.method(Ember, 'findOneAndUpdate', async () => (addJeer(emberJeers)))
		for (const target of [
			`/flames/${flameId}/jeers`,
			`/flames/${flameId}/embers/${emberId}/jeers`,
		]) {
			for (const added of [true, false]) {
				const response = await request.execute(app).post(target)
					.set('x-test-auth', 'yes').set('Accept', 'application/json')
				chai.expect(response).to.have.status(200)
				chai.expect(response.body).to.deep.equal({added})
			}
		}
	})
})
