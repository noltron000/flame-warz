import { Application } from 'express';
import jwt from 'jsonwebtoken';
import Pyro from '../models/pyro';
import getJwtSecret from '../utilities/jwt-secret';

export default function registerAuthRoutes(app: Application): void {
	app.get('/signup', (_req, res) => {
		res.render('pyros-signup.hbs');
	});

	app.post('/signup', async (req, res) => {
		try {
			const pyro = await new Pyro({
				pyroname: req.body.pyroname,
				email: req.body.email,
				password: req.body.password
			}).save();
			const token = jwt.sign({ _id: pyro._id }, getJwtSecret(), { expiresIn: '60 days' });
			res.cookie('nToken', token, { maxAge: 900000, httpOnly: true });
			res.redirect('/');
		} catch (error) {
			console.error(error);
			res.status(400).send({ error: 'Unable to create account' });
		}
	});

	app.get('/login', (_req, res) => {
		res.render('pyros-login.hbs');
	});

	app.post('/login', async (req, res) => {
		try {
			const pyro = await Pyro.findOne({ pyroname: req.body.pyroname })
				.select('+password');
			if (!pyro || !(await pyro.comparePassword(req.body.password))) {
				res.status(401).send({ message: 'Wrong Pyroname or Password' });
				return;
			}

			const token = jwt.sign(
				{ _id: pyro._id, pyroname: pyro.pyroname },
				getJwtSecret(),
				{ expiresIn: '60 days' }
			);
			res.cookie('nToken', token, { maxAge: 900000, httpOnly: true });
			res.redirect('/');
		} catch (error) {
			console.error(error);
			res.status(500).send({ error: 'Unable to log in' });
		}
	});

	app.get('/logout', (_req, res) => {
		res.clearCookie('nToken');
		res.redirect('/');
	});
}
