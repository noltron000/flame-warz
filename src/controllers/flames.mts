import type {Express} from 'express'
import {isValidObjectId} from 'mongoose'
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
		const flame = await Flame.findById(req.params.id).populate('author').lean()
		if (!flame) return res.status(404).send({error: 'flame not found'})
		const [flameCard] = await loadFlameData([flame])
		res.render(join('flames', 'show.hbs'), {flame: flameCard})
	})

	// POST: JEER FLAME
	app.post('/flames/:flameId/jeers', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		if (!isValidObjectId(req.params.flameId)) {
			return res.status(404).send({error: 'flame not found'})
		}
		const flame = await Flame.findOneAndUpdate(
			{_id: req.params.flameId},
			{$addToSet: {jeers: req.pyro._id}},
			{timestamps: false},
		)
		if (!flame) return res.status(404).send({error: 'flame not found'})
		res.redirect(`/flames/${flame.id}`)
	})
}

export {flames}
