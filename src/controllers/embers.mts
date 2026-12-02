import type {Express} from 'express'
import {Ember} from '../models/ember.mts'
import {Flare} from '../models/flare.mts'
import {Pyro} from '../models/pyro.mts'

const embers = (app: Express): void => {
	app.post('/flares/:flareId/embers/:emberId/jeers', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const ember = await Ember.findById(req.params.emberId)
		if (!ember) return res.status(404).send({error: 'ember not found'})
		ember.jeers.push(req.pyro._id)
		await ember.save()
		res.redirect(`/flares/${req.params.flareId}`)
	})

	// CREATE EMBER
	const creationPaths = ['/flares/:flareId/embers', '/flares/:flareId/embers/:emberId/replies']
	app.post(creationPaths, async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const {flareId, emberId} = req.params
		const flare = await Flare.exists({_id: flareId})
		if (!flare) return res.status(404).send({error: 'flare not found'})
		// Replies must reference an ember from the same flare.
		if (emberId !== undefined) {
			const parent = await Ember.exists({_id: emberId, flare: flareId})
			if (!parent) return res.status(404).send({error: 'ember not found'})
		}
		const pyro = await Pyro.exists({_id: req.pyro._id})
		if (!pyro) return res.status(404).send({error: 'pyro not found'})
		await new Ember({
			content: req.body.content,
			author: req.pyro._id,
			flare: flareId,
			parent: emberId,
		}).save()
		res.redirect(`/flares/${flareId}`)
	})
}

export {embers}
