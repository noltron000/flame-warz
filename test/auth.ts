import chai from 'chai';
import chaiHttp from 'chai-http';
import app from '../server';
import Pyro from '../models/pyro';

chai.use(chaiHttp);
const agent = chai.request.agent(app);

describe('Pyro authentication', () => {
	before(async () => {
		await Pyro.deleteMany({ pyroname: 'testone' });
	});

	after(async () => {
		await Pyro.deleteMany({ pyroname: 'testone' });
		agent.close();
	});

	it('rejects login for an unregistered account', async () => {
		const response = await agent
			.post('/login')
			.send({ pyroname: 'wrong', password: 'nope' });
		chai.expect(response).to.have.status(401);
	});

	it('supports signup, logout, and login', async () => {
		const signup = await agent
			.post('/signup')
			.send({ pyroname: 'testone', password: 'password', email: 'email@example.com' });
		chai.expect(signup).to.have.status(200);
		chai.expect(agent).to.have.cookie('nToken');

		const logout = await agent.get('/logout');
		chai.expect(logout).to.have.status(200);
		chai.expect(agent).not.to.have.cookie('nToken');

		const login = await agent
			.post('/login')
			.send({ pyroname: 'testone', password: 'password' });
		chai.expect(login).to.have.status(200);
		chai.expect(agent).to.have.cookie('nToken');
	});
});
