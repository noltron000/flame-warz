import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import type {ErrorRequestHandler} from 'express'
import mongoose from 'mongoose'
import {randomBytes} from 'node:crypto'
import {mock} from 'node:test'
import Ember from '../models/ember.mts'
import Flare from '../models/flare.mts'
import Pyro from '../models/pyro.mts'
import embers from '../controllers/embers.mts'

chai.use(chaiHttp)

const pyroId = '507f1f77bcf86cd799439011'
const flareId = '507f1f77bcf86cd799439012'
const parentId = '507f1f77bcf86cd799439013'

const createApp = () => {
	const app = express()
	app.use(express.urlencoded({extended: false}))
	app.use((req, res, next) => {
		req.pyro = {_id: pyroId}
		next()
	})
	embers(app)
	const errorHandler: ErrorRequestHandler = (err, req, res, next) =>
		res.status(500).send(err.message)
	app.use(errorHandler)
	return app
}

describe('Ember references', () => {
	it('populates flare, nested replies, and author relationships', async function () {
		this.timeout(10000)
		const name = `flamewarz_embers_test_${randomBytes(16).toString('hex')}`
		const connection = await mongoose
			.createConnection(`mongodb://localhost:27017/${name}`, {
				autoIndex: false,
				autoCreate: false,
			})
			.asPromise()
		const created: string[] = []
		try {
			for (const collection of ['embers', 'flares', 'pyros']) {
				await connection.createCollection(collection)
				created.push(collection)
			}
			const EmberModel = connection.model('Ember', Ember.schema, 'embers')
			const FlareModel = connection.model('Flare', Flare.schema, 'flares')
			const PyroModel = connection.model('Pyro', Pyro.schema, 'pyros')
			const author = new mongoose.Types.ObjectId()
			const flare = new mongoose.Types.ObjectId()
			const root = new mongoose.Types.ObjectId()
			const reply = new mongoose.Types.ObjectId()
			const newer = new mongoose.Types.ObjectId()
			await PyroModel.collection.insertOne({_id: author, pyroname: 'test', email: 'test'})
			await FlareModel.collection.insertOne({
				_id: flare,
				title: 'test',
				synopsis: 'test',
				subflame: 'test',
				author,
			})
			await EmberModel.collection.insertMany([
				{_id: root, content: 'root', author, flare, parent: null, creation: new Date(1)},
				{_id: reply, content: 'reply', author, flare, parent: root, creation: new Date(2)},
				{_id: newer, content: 'newer', author, flare, parent: null, creation: new Date(3)},
			])

			const foundFlare = await FlareModel.findById(flare).lean()
			if (!foundFlare) throw new Error('Flare was not found')
			chai.expect(foundFlare.embers).to.have.lengthOf(2)
			const [newest, oldest] = foundFlare.embers
			if (!('content' in newest) || !('content' in oldest)) {
				throw new Error('Flare embers were not populated')
			}
			chai.expect(newest.content).to.equal('newer')
			chai.expect(oldest.content).to.equal('root')
			chai.expect(oldest.embers).to.have.lengthOf(1)
			const nested = oldest.embers[0]
			if (!('content' in nested)) throw new Error('Reply was not populated')
			chai.expect(nested.content).to.equal('reply')

			const foundPyro = await PyroModel.findById(author).lean()
			if (!foundPyro) throw new Error('Pyro was not found')
			chai.expect(foundPyro.embers).to.have.lengthOf(3)
		} finally {
			try {
				for (const collection of created.reverse()) {
					await connection.dropCollection(collection)
				}
			} finally {
				await connection.close()
			}
		}
	})
})

describe('Ember creation', () => {
	let flareExists: boolean
	let parentExists: boolean
	let pyroExists: boolean
	let saveError: Error | undefined
	let saved: InstanceType<typeof Ember> | undefined
	let parentFilter: {_id: string; flare: string} | undefined
	let mocks: Array<{mock: {restore(): void}}>

	beforeEach(() => {
		flareExists = true
		parentExists = true
		pyroExists = true
		saveError = undefined
		saved = undefined
		parentFilter = undefined
		mocks = [
			mock.method(Flare, 'exists', async () => (flareExists ? {_id: flareId} : null)),
			mock.method(Pyro, 'exists', async () => (pyroExists ? {_id: pyroId} : null)),
			mock.method(Ember, 'exists', async (filter: {_id: string; flare: string}) => {
				parentFilter = filter
				return parentExists ? {_id: parentId} : null
			}),
			mock.method(Ember.prototype, 'save', async function (this: InstanceType<typeof Ember>) {
				if (saveError) throw saveError
				saved = this
				return this
			}),
		]
	})

	afterEach(() => mocks.forEach((method) => method.mock.restore()))

	for (const [path, expectedParent] of [
		[`/flares/${flareId}/embers`, null],
		[`/flares/${flareId}/embers/${parentId}/replies`, parentId],
	] as const) {
		it(`creates one ember with parent references for ${path}`, async () => {
			const response = await request
				.execute(createApp())
				.post(path)
				.type('form')
				.send({content: 'A spark'})
				.redirects(0)
			chai.expect(response).to.have.status(302)
			chai.expect(response.headers.location).to.equal(`/flares/${flareId}`)
			if (!saved) throw new Error('Ember was not saved')
			chai.expect(saved.content).to.equal('A spark')
			chai.expect(String(saved.author)).to.equal(pyroId)
			chai.expect(String(saved.flare)).to.equal(flareId)
			chai.expect(saved.parent === null ? null : String(saved.parent)).to.equal(expectedParent)
			if (expectedParent) {
				chai.expect(parentFilter).to.deep.equal({_id: parentId, flare: flareId})
			}
		})

		it(`does not save when the flare is missing for ${path}`, async () => {
			flareExists = false
			const response = await request
				.execute(createApp())
				.post(path)
				.type('form')
				.send({content: 'A spark'})
			chai.expect(response).to.have.status(404)
			chai.expect(response.body.error).to.equal('flare not found')
			chai.expect(saved).to.be.undefined
		})

		it(`does not save when the author is missing for ${path}`, async () => {
			pyroExists = false
			const response = await request
				.execute(createApp())
				.post(path)
				.type('form')
				.send({content: 'A spark'})
			chai.expect(response).to.have.status(404)
			chai.expect(response.body.error).to.equal('pyro not found')
			chai.expect(saved).to.be.undefined
		})

		it(`reports a failed ember save for ${path}`, async () => {
			saveError = new Error('Ember save failed')
			const response = await request
				.execute(createApp())
				.post(path)
				.type('form')
				.send({content: 'A spark'})
			chai.expect(response).to.have.status(500)
			chai.expect(response.text).to.equal('Ember save failed')
			chai.expect(saved).to.be.undefined
		})
	}

	it('does not save a reply when the parent is missing or belongs to another flare', async () => {
		parentExists = false
		const response = await request
			.execute(createApp())
			.post(`/flares/${flareId}/embers/${parentId}/replies`)
			.type('form')
			.send({content: 'A spark'})
		chai.expect(response).to.have.status(404)
		chai.expect(response.body.error).to.equal('ember not found')
		chai.expect(parentFilter).to.deep.equal({_id: parentId, flare: flareId})
		chai.expect(saved).to.be.undefined
	})
})
