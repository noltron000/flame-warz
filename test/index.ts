import chai from 'chai';
import chaiHttp from 'chai-http';
import mongoose from 'mongoose';
import app from '../server';

chai.use(chaiHttp);

describe('site', () => {
	it('serves the home page', async () => {
		const response = await chai.request(app).get('/');
		chai.expect(response).to.have.status(200);
	});

	it('treats an invalid authentication token as signed out', async () => {
		const response = await chai.request(app)
			.get('/')
			.set('Cookie', 'nToken=invalid');
		chai.expect(response).to.have.status(200);
	});
});

after(async () => {
	await mongoose.disconnect();
});
