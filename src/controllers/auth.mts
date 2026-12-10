import jwt from 'jsonwebtoken'
import type {Express} from 'express'
import mongoose from 'mongoose'
import {join} from 'node:path'
import {Pyro} from '../models/pyro.mts'
import {Flame} from '../models/flame.mts'
import {getDateMetadata} from '../utils/dateFormatting.mts'
import {getPyroColor} from '../utils/pyroColor.mts'
import {jwtSecret} from '../utils/env.mts'
import {loadFlameData} from './utils/flameData.mts'

const getPyroDisplayData = (pyro: {pyroname: string; creation?: Date}) => {
	const initial = pyro.pyroname.match(/\p{L}/u)?.[0] ?? '?'
	const uppercaseInitial = initial.toUpperCase()

	return {
		...getDateMetadata(pyro.creation),
		pyroColor: getPyroColor(pyro.pyroname),
		pyroInitial: [...uppercaseInitial].length === 1 ? uppercaseInitial : initial,
	}
}

const auth = (app: Express): void => {
	let indexesReady: Promise<void> | undefined
	const ensureIndexes = async () => {
		const pending = (indexesReady ??= Pyro.createIndexes())
		try {
			await pending
		} catch (error) {
			if (indexesReady === pending) {
				indexesReady = undefined
			}
			throw error
		}
	}

	// GET: INDEX PYRO PAGE
	app.get('/pyros', async (req, res) => {
		const pyros = await Pyro.find({}, '_id pyroname creation', {
			middleware: {pre: false},
		}).lean()
		res.render(join('pyros', 'index'), {
			pyros: pyros.map((pyro) => ({...pyro, ...getPyroDisplayData(pyro)})),
		})
	})

	// GET: SINGLE PYRO PAGE
	app.get('/pyros/:id', async (req, res) => {
		if (!mongoose.isObjectIdOrHexString(req.params.id)) {
			return res.status(404).send({error: 'pyro not found'})
		}
		const pyro = await Pyro.findById(req.params.id, '_id pyroname creation', {
			middleware: {pre: false},
		}).lean()
		if (!pyro) return res.status(404).send({error: 'pyro not found'})

		const flames = await Flame.find(
			{author: pyro._id},
			'_id title body bonfire creation updation jeers',
			{middleware: {pre: false}},
		)
			.sort({creation: -1, _id: -1})
			.populate({
				path: 'embers',
				select: '_id content flame',
				options: {middleware: {pre: false}},
			})
			.lean()

		const flameCards = await loadFlameData(
			flames.map((flame) => ({...flame, author: pyro})),
		)

		res.render(join('pyros', 'show'), {
			pyro: {...pyro, ...getPyroDisplayData(pyro)},
			flames: flameCards,
			isOwnProfile: pyro._id.toString() === req.pyro?._id.toLowerCase(),
		})
	})

	// GET: EDIT PYRO FORM
	app.get('/pyros/:id/edit', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		if (!mongoose.isObjectIdOrHexString(req.params.id)) {
			return res.status(404).send({error: 'pyro not found'})
		}
		if (req.params.id.toLowerCase() !== req.pyro._id.toLowerCase()) {
			return res.status(403).send({error: 'access denied'})
		}
		const pyro = await Pyro.findById(req.params.id, '_id pyroname email', {
			middleware: {pre: false},
		}).lean()
		if (!pyro) return res.status(404).send({error: 'pyro not found'})
		res.render(join('pyros', 'edit'), {pyro})
	})

	// POST: EDIT PYRO
	app.post('/pyros/:id/edit', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		if (!mongoose.isObjectIdOrHexString(req.params.id)) {
			return res.status(404).send({error: 'pyro not found'})
		}
		if (req.params.id.toLowerCase() !== req.pyro._id.toLowerCase()) {
			return res.status(403).send({error: 'access denied'})
		}
		const {pyroname, email} = req.body ?? {}
		if (typeof pyroname !== 'string' || !pyroname.trim() ||
			typeof email !== 'string' || !email.trim()) {
			return res.status(400).send({error: 'Pyroname and email are required'})
		}
		await ensureIndexes()
		try {
			const pyro = await Pyro.findByIdAndUpdate(
				req.params.id,
				{pyroname, email, updation: new Date()},
				{runValidators: true},
			)
			if (!pyro) return res.status(404).send({error: 'pyro not found'})
			res.redirect(`/pyros/${pyro.id}`)
		}
		catch (err) {
			if (
				err instanceof mongoose.mongo.MongoServerError &&
				err.code === 11000 &&
				err.keyPattern?.pyroname === 1
			) {
				return res.status(409).send({error: 'Pyroname is already in use'})
			}
			throw err
		}
	})

	// POST: DELETE PYRO
	app.post('/pyros/:id/delete', async (req, res) => {
		if (!req.pyro) {
			return res.status(401).send({error: 'access denied'})
		}
		if (!mongoose.isObjectIdOrHexString(req.params.id)) {
			return res.status(404).send({error: 'pyro not found'})
		}
		if (req.params.id.toLowerCase() !== req.pyro._id.toLowerCase()) {
			return res.status(403).send({error: 'access denied'})
		}

		const result = await Pyro.deleteOne({_id: req.pyro._id})
		if (result.deletedCount === 0) {
			return res.status(404).send({error: 'pyro not found'})
		}

		res.clearCookie('nToken')
		res.redirect('/')
	})

	// GET: SIGN UP FORM
	app.get('/sign-up', (req, res) => {
		res.render(join('pyros', 'sign-up.hbs'))
	})

	// POST: SIGN UP
	app.post('/sign-up', async (req, res) => {
		if (
			!req.body ||
			typeof req.body.password !== 'string' ||
			req.body.password.length === 0
		) {
			return res.status(400).send({error: 'Password is required'})
		}
		if (
			typeof req.body.password2 !== 'string' ||
			req.body.password !== req.body.password2
		) {
			return res.status(400).send({error: 'Passwords must match'})
		}
		await ensureIndexes()
		// Create Pyro and JWT
		const pyro = new Pyro(req.body)
		try {
			await pyro.save()
			const token = jwt.sign({_id: pyro._id.toString()}, jwtSecret, {
				expiresIn: '60 days',
			})
			res.cookie('nToken', token, {
				maxAge: 900000,
				httpOnly: true,
				sameSite: 'lax',
				secure: process.env.NODE_ENV === 'production',
			})
			res.redirect('/')
		} catch (err) {
			if (
				err instanceof mongoose.mongo.MongoServerError &&
				err.code === 11000 &&
				err.keyPattern?.pyroname === 1
			) {
				return res.status(409).send({error: 'Pyroname is already in use'})
			}
			console.log(err instanceof Error ? err.message : err)
			return res.status(400).send({err})
		}
	})

	// GET: SIGN IN FORM
	app.get('/sign-in', (req, res) => {
		res.render(join('pyros', 'sign-in.hbs'))
	})

	// POST: SIGN IN
	app.post('/sign-in', async (req, res) => {
		await ensureIndexes()
		const {pyroname, password} = req.body
		// Find this pyro name
		const pyro = await Pyro.findOne({pyroname}, 'pyroname password')
		if (
			!pyro ||
			typeof password !== 'string' ||
			!(await pyro.comparePassword(password))
		) {
			return res.status(401).send({
				message: 'Wrong Pyroname or Password',
			})
		}
		const token = jwt.sign(
			{_id: pyro._id.toString(), pyroname: pyro.pyroname},
			jwtSecret,
			{expiresIn: '60 days'},
		)
		res.cookie('nToken', token, {
			maxAge: 900000,
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
		})
		res.redirect('/')
	})

	// POST: SIGN OUT
	app.post('/sign-out', (req, res) => {
		res.clearCookie('nToken')
		res.redirect('/')
	})
}

export {auth}
