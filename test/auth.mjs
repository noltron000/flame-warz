import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import server from '../server.mjs'
import Pyro from '../models/pyro.mjs'

chai.use(chaiHttp)
const should = chai.should()

const agent = request.agent(server)

describe('Pyro', function () {
	after(() => agent.close())

	// invalid login
	it('should not be able to login if they have not registered', (done) => {
		agent
			.post('/login')
			.send({
				email: 'wrong@wrong.com',
				password: 'nope',
			})
			.end(function (err, res) {
				res.status.should.be.equal(401)
				done()
			})
	})

	// signup
	it('should be able to signup', (done) => {
		Pyro.findOneAndDelete({pyroname: 'testone'})
			.then(() => {
				agent
					.post('/signup')
					.send({pyroname: 'testone', password: 'password', email: 'email'})
					.end(function (err, res) {
						res.should.have.status(200)
						agent.should.have.cookie('nToken')
						done()
					})
			})
			.catch(done)
	})

	// logout
	it('should be able to logout', (done) => {
		agent.get('/logout').end(function (err, res) {
			res.should.have.status(200)
			agent.should.not.have.cookie('nToken')
			done()
		})
	})

	// login
	it('should be able to login', (done) => {
		agent
			.post('/login')
			.send({pyroname: 'testone', password: 'password'})
			.end(function (err, res) {
				res.should.have.status(200)
				agent.should.have.cookie('nToken')
				done()
			})
	})
})

// // test/posts.mjs

// before(done => {
// 	agent
// 		.post("/login")
// 		.send({ username: "testone", password: "password" })
// 		.end(function (err, res) {
// 			done();
// 		});
// });
