const chai = require('chai');
const chaiHttp = require('chai-http');
const express = require('express');
const User = require('../models/user');
const Room = require('../models/rooms');
const Post = require('../models/posts');

chai.use(chaiHttp);

const previousSecret = process.env.BLUEDIT_SESSION_SECRET;
process.env.BLUEDIT_SESSION_SECRET = 'test-session-secret';
const bluedit = require('../app');
if (previousSecret === undefined) {
	delete process.env.BLUEDIT_SESSION_SECRET;
} else {
	process.env.BLUEDIT_SESSION_SECRET = previousSecret;
}

const app = express();
app.engine('.hbs', require('express-handlebars')({ extname: '.hbs', defaultLayout: 'main' }));
app.set('view engine', 'hbs');
app.use('/bluedit', bluedit);

describe('Bluedit integration', function () {
	let agent;
	let authenticate;
	let findRoom;
	let findPosts;

	before(function () {
		authenticate = User.authenticate;
		User.authenticate = (username, password, callback) => {
			callback(null, { _id: 'test-user' });
		};
		findRoom = Room.findById;
		Room.findById = (id, callback) => callback(null, { id, topic: 'Test room' });
		findPosts = Post.find;
		Post.find = () => ({
			sort() { return this; },
			populate() { return this; },
			exec(callback) {
				callback(null, [{ id: 'post1', room: 'room1', subject: 'Test post', comments: [] }]);
			}
		});
		agent = chai.request.agent(app);
	});

	after(function () {
		User.authenticate = authenticate;
		Room.findById = findRoom;
		Post.find = findPosts;
		agent.close();
	});

	it('renders navigation and assets under the mount path', async function () {
		const response = await agent.get('/bluedit/');
		chai.expect(response).to.have.status(200);
		chai.expect(response.text).to.include('/bluedit/rooms');
		chai.expect(response.text).to.include('/bluedit/stylesheets/style.css');
		const stylesheet = await agent.get('/bluedit/stylesheets/style.css');
		chai.expect(stylesheet).to.have.status(200);
	});

	it('keeps session login and protected room routes under the mount path', async function () {
		const denied = await agent.get('/bluedit/rooms/new').redirects(0);
		chai.expect(denied).to.redirectTo('/bluedit/login');

		const login = await agent.post('/bluedit/login')
			.type('form')
			.send({ username: 'test', password: 'test' })
			.redirects(0);
		chai.expect(login).to.redirectTo('/bluedit/');

		const room = await agent.get('/bluedit/rooms/new');
		chai.expect(room).to.have.status(200);
		chai.expect(room.text).to.include('action="/bluedit/rooms"');

		const post = await agent.get('/bluedit/rooms/room1');
		chai.expect(post).to.have.status(200);
		chai.expect(post.text).to.include('action="/bluedit/rooms/room1/posts/post1"');
		chai.expect(post.text).to.include('/bluedit/rooms/room1/posts/post1/comments/new');
	});
});
