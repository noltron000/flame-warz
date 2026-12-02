import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import Ember from '../models/ember.mjs'
import Flare from '../models/flare.mjs'
import Pyro from '../models/pyro.mjs'
import embers from '../controllers/embers.mjs'

chai.use(chaiHttp)

const createApp = () => {
	const app = express()
	app.use(express.urlencoded({extended: false}))
	app.use((req, res, next) => {
		req.pyro = {_id: '507f1f77bcf86cd799439011'}
		next()
	})
	embers(app)
	app.use((err, req, res, next) => res.status(500).send(err.message))
	return app
}

describe('Ember creation', () => {
	for (const path of ['/flares/flare1/embers', '/flares/flare1/embers/ember1/replies']) {
		it(`waits for parent and Pyro saves for ${path}`, async () => {
			const saveEmber = Ember.prototype.save
			const findEmber = Ember.findById
			const findFlare = Flare.findById
			const findPyro = Pyro.findById
			const events = []
			const parent = {
				embers: [],
				save: async () => {
					await Promise.resolve()
					events.push('parent saved')
				},
			}
			const pyro = {
				embers: [],
				save: async () => {
					await Promise.resolve()
					events.push('Pyro saved')
				},
			}
			try {
				Ember.prototype.save = async function () {
					return this
				}
				Ember.findById = async () => parent
				Flare.findById = async () => parent
				Pyro.findById = async () => {
					events.push('Pyro found')
					return pyro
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
				Ember.findById = findEmber
				Flare.findById = findFlare
				Pyro.findById = findPyro
			}
		})
	}

	it('reports a parent save failure before updating the Pyro', async () => {
		const saveEmber = Ember.prototype.save
		const findFlare = Flare.findById
		const findPyro = Pyro.findById
		let pyroLookedUp = false
		try {
			Ember.prototype.save = async function () {
				return this
			}
			Flare.findById = async () => ({
				embers: [],
				save: async () => {
					throw new Error('Flare save failed')
				},
			})
			Pyro.findById = async () => {
				pyroLookedUp = true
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
			Flare.findById = findFlare
			Pyro.findById = findPyro
		}
	})
})