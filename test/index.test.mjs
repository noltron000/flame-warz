import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import server from '../server.mjs'

chai.use(chaiHttp)

describe('site', () => {
	it('Should have home page', async () => {
		const response = await request.execute(server).get('/')
		chai.expect(response).to.have.status(200)
	})
})
