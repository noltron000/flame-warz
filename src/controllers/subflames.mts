import type {Express} from 'express'
import {join} from 'node:path'
import SubFlame from '../models/subflame.mts'
import Flare from '../models/flare.mts'

export default (app: Express): void => {
	// INDEX all subflames
	app.get('/f', async (req, res) => {
		const subflames = await SubFlame.find({}).lean()
		res.render(join('subflames', 'index'), {subflames})
	})

	// NEW subflames form
	app.get('/f/new', (req, res) => {
		res.render(join('subflames', 'new'))
	})

	// CREATE subflames
	app.post('/f/new', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		// instantiate instance of subflame model
		const subflame = new SubFlame(req.body)
		// save instance of subflame model to db
		await subflame.save()
		res.redirect('/f')
	})

	// SHOW single subflame
	app.get('/f/:id', async (req, res) => {
		// look up subflame
		const subflame = await SubFlame.findById(req.params.id).lean()
		const flare = await Flare.find({subflame: req.params.id}).lean()
		res.render(join('subflames', 'show'), {subflame, flare})
	})

	app.get('/f/:id/edit', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const subflame = await SubFlame.findById(req.params.id).lean()
		if (!subflame) return res.status(404).send({error: 'subflame not found'})
		res.render(join('subflames', 'edit'), {subflame})
	})

	app.post('/f/:id/edit', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const subflame = await SubFlame.findByIdAndUpdate(
			req.params.id,
			{title: req.body.title, synopsis: req.body.synopsis},
			{runValidators: true},
		)
		if (!subflame) return res.status(404).send({error: 'subflame not found'})
		res.redirect(`/f/${subflame.id}`)
	})

	// DELETE subflame
	app.get('/f/:id', (req, res) => {})
}
