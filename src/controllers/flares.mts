import type {Express} from 'express'
import {isValidObjectId} from 'mongoose'
import {join} from 'node:path'
import SubFlame from '../models/subflame.mts'
import Flare from '../models/flare.mts'
import Pyro from '../models/pyro.mts'

export default (app: Express): void => {
	// INDEX all flares
	app.get('/flares', async (req, res) => {
		const flares = await Flare.find({}).populate('author').lean()
		res.render(join('flares', 'index'), {flares})
	})

	// NEW flares form
	app.get('/flares/new', async (req, res) => {
		const subflames = await SubFlame.find({}).lean()
		const choices = subflames.map((subflame) => ({
			_id: subflame._id,
			title: subflame.title,
			selected:
				typeof req.query.subflame === 'string' &&
				String(subflame._id) === req.query.subflame,
		}))
		res.render(join('flares', 'new'), {
			subflames: choices,
			selectedSubflame: choices.some((subflame) => subflame.selected),
		})
	})

	// CREATE flares
	app.post('/flares/new', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		// INSTANTIATE INSTANCE OF FLARE MODEL
		const flare = new Flare(req.body)
		flare.author = req.pyro._id
		// SAVE INSTANCE OF EMBER MODEL TO DB
		await flare.save()
		const pyro = await Pyro.findById(flare.author)
		if (!pyro) return res.status(404).send({error: 'pyro not found'})
		pyro.flares.unshift(flare)
		await pyro.save()
		res.redirect(`/flares/${flare._id}`)
	})

	// SHOW single flare
	app.get('/flares/:id', async (req, res) => {
		// LOOK UP THE POST
		if (!isValidObjectId(req.params.id)) {
			return res.status(404).send({error: 'flare not found'})
		}
		const flare = await Flare.findById(req.params.id).populate('author').lean()
		if (!flare) return res.status(404).send({error: 'flare not found'})
		res.render(join('flares', 'show.hbs'), {flare})
	})

	// EDIT flare form
	// TODO
	app.get('/flares/:id', (req, res) => {
		res.render(join('flares', 'edit'))
	})

	// UPDATE flare
	// TODO
	app.get('/flares/:id', (req, res) => {})

	app.post('/flares/:flareId/jeers', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const flare = await Flare.findById(req.params.flareId)
		if (!flare) return res.status(404).send({error: 'flare not found'})
		flare.jeers.push(req.pyro._id)
		await flare.save()
		res.redirect(`/flares/${flare.id}`)
	})

	// DELETE flare
	// TODO
	app.get('/flares/:id', (req, res) => {})
}
