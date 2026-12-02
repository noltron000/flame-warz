import type {Express} from 'express'
import Ember from '../models/ember.mts'
import Flare from '../models/flare.mts'
import Pyro from '../models/pyro.mts'

export default (app: Express): void => {
	app.post('/flares/:flareId/embers/:emberId/jeers', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const ember = await Ember.findById(req.params.emberId)
		if (!ember) return res.status(404).send({error: 'ember not found'})
		ember.jeers.push(req.pyro._id)
		await ember.save()
		res.redirect(`/flares/${req.params.flareId}`)
	})

	// CREATE EMBER
	app.post('/flares/:flareId/embers', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const flare = await Flare.exists({_id: req.params.flareId})
		if (!flare) return res.status(404).send({error: 'flare not found'})
		const pyro = await Pyro.exists({_id: req.pyro._id})
		if (!pyro) return res.status(404).send({error: 'pyro not found'})
		await new Ember({
			content: req.body.content,
			author: req.pyro._id,
			flare: req.params.flareId,
		}).save()
		res.redirect(`/flares/${req.params.flareId}`)
	})

	// CREATE NESTED EMBER
	app.post('/flares/:flareId/embers/:emberId/replies', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const flare = await Flare.exists({_id: req.params.flareId})
		if (!flare) return res.status(404).send({error: 'flare not found'})
		const parent = await Ember.exists({_id: req.params.emberId, flare: req.params.flareId})
		if (!parent) return res.status(404).send({error: 'ember not found'})
		const pyro = await Pyro.exists({_id: req.pyro._id})
		if (!pyro) return res.status(404).send({error: 'pyro not found'})
		await new Ember({
			content: req.body.content,
			author: req.pyro._id,
			flare: req.params.flareId,
			parent: req.params.emberId,
		}).save()
		res.redirect(`/flares/${req.params.flareId}`)
	})
}
