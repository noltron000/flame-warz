import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import type {ErrorRequestHandler} from 'express'
import mongoose from 'mongoose'
import {randomBytes} from 'node:crypto'
import {mock} from 'node:test'
import {Ember} from '../models/ember.mts'
import {Flame} from '../models/flame.mts'
import {Pyro} from '../models/pyro.mts'
import {embers} from '../controllers/embers.mts'

chai.use(chaiHttp)

const pyroId = '507f1f77bcf86cd799439011'
const flameId = '507f1f77bcf86cd799439012'
const parentId = '507f1f77bcf86cd799439013'

const app = express()
app.use(express.urlencoded({extended: false}))
app.use((req, res, next) => {
	req.pyro = {_id: pyroId}
	next()
})

embers(app)
const errorHandler: ErrorRequestHandler = (err, req, res, next) => (
	res.status(500).send(err.message)
)

app.use(errorHandler)
const createEmber = (path: string) => (
	request.execute(app).post(path).type('form').send({content: 'A spark'}).redirects(0)
)

describe('Ember references', () => {
	it('populates flame, nested replies, and author relationships', async function () {
		this.timeout(10000)
		const name = `flame-warz-embers-test-${randomBytes(16).toString('hex')}`
		const connection = await mongoose
			.createConnection(`mongodb://localhost:27017/${name}`, {
				autoIndex: false,
				autoCreate: false,
			})
			.asPromise()
		const created: string[] = []
		try {
			for (const collection of ['embers', 'flames', 'pyros']) {
				await connection.createCollection(collection)
				created.push(collection)
			}
			const EmberModel = connection.model('Ember', Ember.schema, 'embers')
			const FlameModel = connection.model('Flame', Flame.schema, 'flames')
			const PyroModel = connection.model('Pyro', Pyro.schema, 'pyros')
			const author = new mongoose.Types.ObjectId()
			const flame = new mongoose.Types.ObjectId()
			const root = new mongoose.Types.ObjectId()
			const reply = new mongoose.Types.ObjectId()
			const newer = new mongoose.Types.ObjectId()
			await PyroModel.collection.insertOne({_id: author, pyroname: 'test', email: 'test'})
			await FlameModel.collection.insertOne({
				_id: flame,
				title: 'test',
				body: 'test',
				bonfire: 'test',
				author,
			})
			await EmberModel.collection.insertMany([
				{_id: root, content: 'root', author, flame, parent: null, creation: new Date(1)},
				{
					_id: reply,
					content: 'reply',
					author,
					flame,
					parent: root,
					creation: new Date(2),
				},
				{
					_id: newer,
					content: 'newer',
					author,
					flame,
					parent: null,
					creation: new Date(3),
				},
			])

			const foundFlame = await FlameModel.findById(flame).lean()
			if (!foundFlame) throw new Error('Flame was not found')
			chai.expect(foundFlame.embers).to.have.lengthOf(2)
			const [newest, oldest] = foundFlame.embers
			if (!('content' in newest) || !('content' in oldest)) {
				throw new Error('Flame embers were not populated')
			}
			chai.expect(newest.content).to.equal('newer')
			chai.expect(oldest.content).to.equal('root')
			if (typeof oldest.author !== 'object' || !('pyroname' in oldest.author)) {
				throw new Error('Ember author was not populated')
			}
			chai.expect(oldest.author.pyroname).to.equal('test')
			chai.expect(oldest.embers).to.have.lengthOf(1)
			const nested = oldest.embers[0]
			if (!('content' in nested)) throw new Error('Reply was not populated')
			chai.expect(nested.content).to.equal('reply')
			if (typeof nested.author !== 'object' || !('pyroname' in nested.author)) {
				throw new Error('Nested ember author was not populated')
			}
			chai.expect(nested.author.pyroname).to.equal('test')

			const foundPyro = await PyroModel.findById(author).lean()
			if (!foundPyro) throw new Error('Pyro was not found')
			chai.expect(foundPyro.embers).to.have.lengthOf(3)

			const [listed] = await FlameModel.find({_id: flame}).lean()
			chai.expect(listed.embers).to.have.lengthOf(2)
			if (!('content' in listed.embers[0]))
				throw new Error('Flame embers were not populated')
			chai.expect(listed.embers[0].content).to.equal('newer')

			const timestamped = await new EmberModel({
				content: 'timestamped',
				author,
				flame,
			}).save()
			const creationTime = timestamped.creation.getTime()
			chai.expect(timestamped.updation?.getTime()).to.equal(creationTime)
			await new Promise((resolve) => (setTimeout(resolve, 5)))
			timestamped.content = 'updated'
			await timestamped.save()
			chai.expect(timestamped.updation?.getTime()).to.be.greaterThan(creationTime)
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
	let parentExists: boolean
	let failure: 'flame' | 'pyro' | 'save' | undefined
	let saved: InstanceType<typeof Ember> | undefined
	let parentFilter: {_id: string; flame: string} | undefined

	beforeEach(() => {
		parentExists = true
		failure = undefined
		saved = undefined
		parentFilter = undefined
		mock.method(Flame, 'exists', async () => (
			failure === 'flame' ? null : {_id: flameId}
		),
		)
		mock.method(Pyro, 'exists', async () => (failure === 'pyro' ? null : {_id: pyroId}))
		mock.method(Ember, 'exists', async (filter: {_id: string; flame: string}) => {
			parentFilter = filter
			return parentExists ? {_id: parentId} : null
		})
		mock.method(
			Ember.prototype,
			'save',
			async function (this: InstanceType<typeof Ember>) {
				if (failure === 'save') throw new Error('Ember save failed')
				saved = this
				return this
			},
		)
	})

	for (const [path, expectedParent] of [
		[`/flames/${flameId}/embers`, null],
		[`/flames/${flameId}/embers/${parentId}/replies`, parentId],
	] as const) {
		it(`creates one ember with parent references for ${path}`, async () => {
			const response = await createEmber(path)
			chai.expect(response).to.have.status(302)
			chai.expect(response.headers.location).to.equal(`/flames/${flameId}`)
			if (!saved) throw new Error('Ember was not saved')
			chai.expect(saved.content).to.equal('A spark')
			chai.expect(String(saved.author)).to.equal(pyroId)
			chai.expect(String(saved.flame)).to.equal(flameId)
			chai
				.expect(saved.parent === null ? null : String(saved.parent))
				.to.equal(expectedParent)
			if (expectedParent) {
				chai.expect(parentFilter).to.deep.equal({_id: parentId, flame: flameId})
			}
		})

		for (const [cause, status, message] of [
			['flame', 404, 'flame not found'],
			['pyro', 404, 'pyro not found'],
			['save', 500, 'Ember save failed'],
		] as const) {
			it(`reports ${cause} failure without saving for ${path}`, async () => {
				failure = cause
				const response = await createEmber(path)
				chai.expect(response).to.have.status(status)
				chai
					.expect(status === 500 ? response.text : response.body.error)
					.to.equal(message)
				chai.expect(saved).to.be.undefined
			})
		}
	}

	it('does not save a reply when the parent is missing or belongs to another flame', async () => {
		parentExists = false
		const response = await createEmber(`/flames/${flameId}/embers/${parentId}/replies`)
		chai.expect(response).to.have.status(404)
		chai.expect(response.body.error).to.equal('ember not found')
		chai.expect(parentFilter).to.deep.equal({_id: parentId, flame: flameId})
		chai.expect(saved).to.be.undefined
	})
})
