import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import Flare from '../models/flare.mjs'
import Pyro from '../models/pyro.mjs'
import flares from '../controllers/flares.mjs'

chai.use(chaiHttp)

describe('Flare creation', function () {
	it('saves a flare and associates it with its Pyro', async function () {
		const app = express()
		app.use(express.urlencoded({extended: false}))
		app.use((req, res, next) => {
			req.pyro = {_id: '507f1f77bcf86cd799439011'}
			next()
		})
		flares(app)

		const saveFlare = Flare.prototype.save
		const findPyro = Pyro.findById
		const pyro = {flares: [], save: () => Promise.resolve()}
		try {
			Flare.prototype.save = function () {
				return Promise.resolve(this)
			}
			Pyro.findById = () => Promise.resolve(pyro)
			const response = await request
				.execute(app)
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
})
