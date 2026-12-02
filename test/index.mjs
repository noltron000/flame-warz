import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import server from '../server.mjs'

const should = chai.should()

chai.use(chaiHttp)

describe('site', () => {
	// Describe what you are testing
	it('Should have home page', (done) => {
		// Describe what should happen
		// In this case we test that the home page loads
		request
			.execute(server)
			.get('/')
			.end((err, res) => {
				if (err) {
					return done(err)
				}
				res.status.should.be.equal(200)
				return done() // Call done if the test completed successfully.
			})
	})
})
