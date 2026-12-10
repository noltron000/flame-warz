import type {Express} from 'express'
import {isValidObjectId} from 'mongoose'
import type {Types} from 'mongoose'
import {join} from 'node:path'
import {Bonfire} from '../models/bonfire.mts'
import {Flame} from '../models/flame.mts'
import {Pyro} from '../models/pyro.mts'
import {loadFlameData} from './utils/flameData.mts'

const flames = (app: Express): void => {
	// GET: INDEX FLAMES PAGE
	app.get('/flames', async (req, res) => {
		// Obtain all flames from the database.
		const flames = await Flame.find({}).populate('author').lean()

		const flameCards = await loadFlameData(flames)
		res.render(join('flames', 'index'), {flames: flameCards})
	})

	// GET: NEW FLAME FORM
	app.get('/flames/new', async (req, res) => {
		const bonfires = await Bonfire.find({}).lean()
		const choices = bonfires.map((bonfire) => ({
			_id: bonfire._id,
			title: bonfire.title,
			selected:
				typeof req.query.bonfire === 'string' &&
				String(bonfire._id) === req.query.bonfire,
		}))
		res.render(join('flames', 'new'), {
			bonfires: choices,
			selectedBonfire: choices.some((bonfire) => (bonfire.selected)),
		})
	})

	// POST: CREATE FLAME
	app.post('/flames/new', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const flame = new Flame(req.body)
		flame.author = req.pyro._id
		await flame.save()
		const pyro = await Pyro.findById(flame.author)
		if (!pyro) return res.status(404).send({error: 'pyro not found'})
		pyro.flames.unshift(flame)
		await pyro.save()
		res.redirect(`/flames/${flame._id}`)
	})

	// GET: SINGLE FLAME PAGE
	app.get('/flames/:id', async (req, res) => {
		if (!isValidObjectId(req.params.id)) {
			return res.status(404).send({error: 'flame not found'})
		}
		const flame = await Flame.findById(req.params.id)
			.populate<{author: {_id: Types.ObjectId} | null}>('author').lean()
		if (!flame) return res.status(404).send({error: 'flame not found'})
		const [flameCard] = await loadFlameData([flame])
		const isOwner = !!req.pyro && !!flame.author &&
			String(flame.author._id).toLowerCase() === req.pyro._id.toLowerCase()
		res.render(join('flames', 'show.hbs'), {flame: flameCard, isOwner})
	})

	// GET: EDIT FLAME FORM
	app.get('/flames/:id/edit', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		if (!isValidObjectId(req.params.id)) {
			return res.status(404).send({error: 'flame not found'})
		}
		const flame = await Flame.findById(req.params.id, '_id title body bonfire author', {
			middleware: {pre: false},
		}).lean()
		if (!flame) return res.status(404).send({error: 'flame not found'})
		if (!flame.author || String(flame.author).toLowerCase() !== req.pyro._id.toLowerCase()) {
			return res.status(403).send({error: 'access denied'})
		}
		const bonfires = await Bonfire.find({}, '_id title').lean()
		const choices = bonfires.map((bonfire) => ({
			_id: bonfire._id,
			title: bonfire.title,
			selected: String(bonfire._id).toLowerCase() === flame.bonfire.toLowerCase(),
		}))
		res.render(join('flames', 'edit'), {
			flame,
			bonfires: choices,
			selectedBonfire: choices.some((bonfire) => (bonfire.selected)),
		})
	})

	// POST: EDIT FLAME
	app.post('/flames/:id/edit', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		if (!isValidObjectId(req.params.id)) {
			return res.status(404).send({error: 'flame not found'})
		}
		const existing = await Flame.findById(req.params.id, 'author', {
			middleware: {pre: false},
		}).lean()
		if (!existing) return res.status(404).send({error: 'flame not found'})
		if (!existing.author || String(existing.author).toLowerCase() !== req.pyro._id.toLowerCase()) {
			return res.status(403).send({error: 'access denied'})
		}
		const {title, body, bonfire} = req.body ?? {}
		if (typeof title !== 'string' || !title.trim() ||
			typeof body !== 'string' || !body.trim() ||
			typeof bonfire !== 'string' || !bonfire.trim()) {
			return res.status(400).send({error: 'Title, body, and bonfire are required'})
		}
		const flame = await Flame.findOneAndUpdate(
			{_id: req.params.id, author: req.pyro._id},
			{title, body, bonfire},
			{runValidators: true},
		)
		if (!flame) return res.status(404).send({error: 'flame not found'})
		res.redirect(`/flames/${flame.id}`)
	})

	// POST: JEER FLAME
	app.post('/flames/:flameId/jeers', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const pyroId = req.pyro._id
		if (!isValidObjectId(req.params.flameId)) {
			return res.status(404).send({error: 'flame not found'})
		}
		const flame = await Flame.findOneAndUpdate(
			{_id: req.params.flameId},
			{$addToSet: {jeers: pyroId}},
			{timestamps: false, returnDocument: 'before'},
		)
		if (!flame) return res.status(404).send({error: 'flame not found'})
		res.vary('Accept')
		if (req.accepts(['html', 'json']) === 'json') {
			const added = !flame.jeers.some((pyro) => (
				String(pyro).toLowerCase() === pyroId.toLowerCase()
			))
			return res.json({added})
		}
		res.sendStatus(204)
	})
}

export {flames}
