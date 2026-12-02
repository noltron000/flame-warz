import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import express from 'express'
import type {ErrorRequestHandler} from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import {mock} from 'node:test'
import server from '../server.mts'
import Pyro from '../models/pyro.mts'
import auth from '../controllers/auth.mts'
import {jwtSecret} from '../utilities/env.mts'

chai.use(chaiHttp)

const agent = request.agent(server)

describe('Pyro', () => {
	after(() => agent.close())

	// invalid login
	it('should not be able to login if they have not registered', async () => {
		const response = await agent
			.post('/login')
			.send({
				email: 'wrong@wrong.com',
				password: 'nope',
			})
		chai.expect(response).to.have.status(401)
	})

	// signup
	it('should be able to signup', async () => {
		await Pyro.findOneAndDelete({pyroname: 'testone'})
		const response = await agent
			.post('/signup')
			.send({pyroname: 'testone', password: 'password', email: 'email'})
		chai.expect(response).to.have.status(200)
		chai.expect(agent).to.have.cookie('nToken')
	})

	it('should reject an incorrect password', async () => {
		const response = await agent
			.post('/login')
			.send({pyroname: 'testone', password: 'wrong'})
		chai.expect(response).to.have.status(401)
	})

	it('should reject a missing password', async () => {
		const response = await agent.post('/login').send({pyroname: 'testone'})
		chai.expect(response).to.have.status(401)
	})

	it('passes password comparison failures to the error handler', async () => {
		const app = express()
		app.use(express.json())
		auth(app)
		const errorHandler: ErrorRequestHandler = (err, req, res, next) =>
			res.status(500).send(err.message)
		app.use(errorHandler)
		const findPyro = mock.method(Pyro, 'findOne', async () => ({
			comparePassword: async () => {
				throw new Error('comparison failed')
			},
		}))
		try {
			const response = await request
				.execute(app)
				.post('/login')
				.send({pyroname: 'testone', password: 'password'})
			chai.expect(response).to.have.status(500)
			chai.expect(response.text).to.equal('comparison failed')
		} finally {
			findPyro.mock.restore()
		}
	})

	it('signs login sessions with the configured secret', async () => {
		const app = express()
		app.use(express.json())
		auth(app)
		const id = new mongoose.Types.ObjectId()
		const findPyro = mock.method(Pyro, 'findOne', async () => ({
			_id: id,
			pyroname: 'test',
			comparePassword: async () => true,
		}))
		try {
			const response = await request
				.execute(app)
				.post('/login')
				.send({pyroname: 'test', password: 'password'})
				.redirects(0)
			chai.expect(response).to.have.status(302)
			const cookie = response.headers['set-cookie'][0]
			const token = cookie.split(';')[0].slice('nToken='.length)
			const payload = jwt.verify(token, jwtSecret)
			if (typeof payload !== 'object') throw new Error('Invalid session payload')
			chai.expect(payload._id).to.equal(id.toString())
		} finally {
			findPyro.mock.restore()
		}
	})

	// logout
	it('should be able to logout', async () => {
		const response = await agent.get('/logout')
		chai.expect(response).to.have.status(200)
		chai.expect(agent).not.to.have.cookie('nToken')
	})

	// login
	it('should be able to login', async () => {
		const response = await agent
			.post('/login')
			.send({pyroname: 'testone', password: 'password'})
		chai.expect(response).to.have.status(200)
		chai.expect(agent).to.have.cookie('nToken')
	})
})
