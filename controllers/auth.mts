import jwt from 'jsonwebtoken'
import type {Express} from 'express'
import Pyro from '../models/pyro.mts'

export default (app: Express): void => {
	app.get('/pyros', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const pyros = await Pyro.find({}, 'pyroname').lean()
		res.render('pyros-index', {pyros})
	})

	// SIGN UP FORM
	app.get('/signup', (req, res) => {
		res.render('pyros-signup.hbs')
	})

	// SIGN UP POST
	app.post('/signup', async (req, res) => {
		// Create Pyro and JWT
		const pyro = new Pyro(req.body)
		try {
			await pyro.save()
			const secret = process.env.SECRET
			if (!secret) throw new Error('SECRET environment variable is required')
			const token = jwt.sign({_id: pyro._id.toString()}, secret, {
				expiresIn: '60 days',
			})
			res.cookie('nToken', token, {maxAge: 900000, httpOnly: true})
			res.redirect('/')
		} catch (err) {
			console.log(err instanceof Error ? err.message : err)
			return res.status(400).send({err})
		}
	})

	// LOGIN FORM
	app.get('/login', (req, res) => {
		res.render('pyros-login.hbs')
	})

	// LOGIN POST
	app.post('/login', async (req, res) => {
		const {pyroname, password} = req.body
		// Find this pyro name
		const pyro = await Pyro.findOne({pyroname}, 'pyroname password')
		if (!pyro || typeof password !== 'string' || !(await pyro.comparePassword(password))) {
			return res.status(401).send({
				message: 'Wrong Pyroname or Password',
			})
		}
		const secret = process.env.SECRET
		if (!secret) throw new Error('SECRET environment variable is required')
		const token = jwt.sign({_id: pyro._id.toString(), pyroname: pyro.pyroname}, secret, {
			expiresIn: '60 days',
		})
		res.cookie('nToken', token, {maxAge: 900000, httpOnly: true})
		res.redirect('/')
	})

	// LOGOUT
	app.get('/logout', (req, res) => {
		res.clearCookie('nToken')
		res.redirect('/')
	})
}
