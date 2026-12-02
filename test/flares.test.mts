import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import Flare from '../models/flare.mts'
import Pyro from '../models/pyro.mts'
import flares from '../controllers/flares.mts'

chai.use(chaiHttp)

const createApp = () => {
	const app = express()
	app.use(express.urlencoded({extended: false}))
	app.use((req, res, next) => {
		req.pyro = {_id: '507f1f77bcf86cd799439011'}
		next()
	})
	flares(app)
	app.use((err, req, res, next) => res.status(500).send(err.message))
	return app
}

describe('Flare creation', () => {
	it('saves a flare and associates it with its Pyro', async () => {
		const saveFlare = Flare.prototype.save
		const findPyro = Pyro.findById
		const pyro = {flares: [], save: () => Promise.resolve()}
		try {
			Flare.prototype.save = function () {
				return Promise.resolve(this)
			}
			Pyro.findById = () => Promise.resolve(pyro)
			const response = await request
				.execute(createApp())
				.post('/flares/new')
				.type('form')
				.send({title: 'A flare', synopsis: 'A synopsis', subflame: 'test'})
				.redirects(0)
			chai.expect(response).to.have.status(302)
			chai.expect(pyro.flares).to.have.lengthOf(1)
			chai.expect(pyro.flares[0].title).to.equal('A flare')
			chai.expect(response.headers.location).to.equal('/flares/' + pyro.flares[0]._id)
		} finally {
			Flare.prototype.save = saveFlare
			Pyro.findById = findPyro
		}
	})

	it('reports a failed Pyro save instead of redirecting', async () => {
		const saveFlare = Flare.prototype.save
		const findPyro = Pyro.findById
		try {
			Flare.prototype.save = async function () {
				return this
			}
			Pyro.findById = async () => ({
				flares: [],
				save: async () => {
					throw new Error('Pyro save failed')
				},
			})
			const response = await request
				.execute(createApp())
				.post('/flares/new')
				.type('form')
				.send({title: 'A flare', synopsis: 'A synopsis', subflame: 'test'})
			chai.expect(response).to.have.status(500)
			chai.expect(response.text).to.equal('Pyro save failed')
		} finally {
			Flare.prototype.save = saveFlare
			Pyro.findById = findPyro
		}
	})
})
