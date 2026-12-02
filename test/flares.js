const chai = require('chai')
const {default: chaiHttp, request} = require('chai-http')
const express = require('express')
const Flare = require('../models/flare')
const Pyro = require('../models/pyro')

chai.use(chaiHttp)

describe('Flare creation', function () {
	it('saves a flare and associates it with its Pyro', async function () {
		const app = express()
		app.use(express.urlencoded({extended: false}))
		app.use((req, res, next) => {
			req.pyro = {_id: '507f1f77bcf86cd799439011'}
			next()
		})
		require('../controllers/flares')(app)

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
