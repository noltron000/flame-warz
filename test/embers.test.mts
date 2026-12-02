import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import type {ErrorRequestHandler} from 'express'
import {mock} from 'node:test'
import Ember from '../models/ember.mts'
import Flare from '../models/flare.mts'
import Pyro from '../models/pyro.mts'
import embers from '../controllers/embers.mts'

chai.use(chaiHttp)

const createApp = () => {
	const app = express()
	app.use(express.urlencoded({extended: false}))
	app.use((req, res, next) => {
		req.pyro = {_id: '507f1f77bcf86cd799439011'}
		next()
	})
	embers(app)
	const errorHandler: ErrorRequestHandler = (err, req, res, next) =>
		res.status(500).send(err.message)
	app.use(errorHandler)
	return app
}

describe('Ember creation', () => {
	for (const path of ['/flares/flare1/embers', '/flares/flare1/embers/ember1/replies']) {
		it(`waits for parent and Pyro saves for ${path}`, async () => {
			const saveEmber = Ember.prototype.save
			const events: string[] = []
			const parent = {
				embers: [] as Array<InstanceType<typeof Ember>>,
				save: async () => {
					await Promise.resolve()
					events.push('parent saved')
				},
			}
			const pyro = {
				embers: [] as Array<InstanceType<typeof Ember>>,
				save: async () => {
					await Promise.resolve()
					events.push('Pyro saved')
				},
			}
			const findEmber = mock.method(Ember, 'findById', async () => parent)
			const findFlare = mock.method(Flare, 'findById', async () => parent)
			const findPyro = mock.method(Pyro, 'findById', async () => {
				events.push('Pyro found')
				return pyro
			})
			try {
				Ember.prototype.save = async function () {
					return this
				}
				const response = await request
					.execute(createApp())
					.post(path)
					.type('form')
					.send({content: 'A spark'})
					.redirects(0)
				chai.expect(response).to.have.status(302)
				chai.expect(response.headers.location).to.equal('/flares/flare1')
				chai.expect(events).to.deep.equal(['parent saved', 'Pyro found', 'Pyro saved'])
				chai.expect(parent.embers[0].content).to.equal('A spark')
				chai.expect(pyro.embers[0]).to.equal(parent.embers[0])
			} finally {
				Ember.prototype.save = saveEmber
				findEmber.mock.restore()
				findFlare.mock.restore()
				findPyro.mock.restore()
			}
		})
	}

	it('reports a parent save failure before updating the Pyro', async () => {
		const saveEmber = Ember.prototype.save
		let pyroLookedUp = false
		const findFlare = mock.method(Flare, 'findById', async () => ({
			embers: [],
			save: async () => {
				throw new Error('Flare save failed')
			},
		}))
		const findPyro = mock.method(Pyro, 'findById', async () => {
			pyroLookedUp = true
		})
		try {
			Ember.prototype.save = async function () {
				return this
			}
			const response = await request
				.execute(createApp())
				.post('/flares/flare1/embers')
				.type('form')
				.send({content: 'A spark'})
			chai.expect(response).to.have.status(500)
			chai.expect(response.text).to.equal('Flare save failed')
			chai.expect(pyroLookedUp).to.equal(false)
		} finally {
			Ember.prototype.save = saveEmber
			findFlare.mock.restore()
			findPyro.mock.restore()
		}
	})
})