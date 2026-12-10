import type {Express} from 'express'
import {isValidObjectId} from 'mongoose'
import {Ember} from '../models/ember.mts'
import {Flame} from '../models/flame.mts'
import {Pyro} from '../models/pyro.mts'

const embers = (app: Express): void => {
	// POST: JEER EMBER
	app.post('/flames/:flameId/embers/:emberId/jeers', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const pyroId = req.pyro._id
		const {flameId, emberId} = req.params
		if (!isValidObjectId(flameId) || !isValidObjectId(emberId)) {
			return res.status(404).send({error: 'ember not found'})
		}
		const ember = await Ember.findOneAndUpdate(
			{_id: emberId, flame: flameId},
			{$addToSet: {jeers: pyroId}},
			{timestamps: false, returnDocument: 'before'},
		)
		if (!ember) return res.status(404).send({error: 'ember not found'})
		res.vary('Accept')
		if (req.accepts(['html', 'json']) === 'json') {
			const added = !ember.jeers.some((pyro) => (
				String(pyro).toLowerCase() === pyroId.toLowerCase()
			))
			return res.json({added})
		}
		res.sendStatus(204)
	})

	// POST: CREATE EMBER OR REPLY
	const creationPaths = [
		'/flames/:flameId/embers',
		'/flames/:flameId/embers/:emberId/replies',
	]
	app.post(creationPaths, async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const {flameId, emberId} = req.params
		const flame = await Flame.exists({_id: flameId})
		if (!flame) return res.status(404).send({error: 'flame not found'})
		// Replies must reference an ember from the same flame.
		if (emberId !== undefined) {
			const parent = await Ember.exists({_id: emberId, flame: flameId})
			if (!parent) return res.status(404).send({error: 'ember not found'})
		}
		const pyro = await Pyro.exists({_id: req.pyro._id})
		if (!pyro) return res.status(404).send({error: 'pyro not found'})
		await new Ember({
			content: req.body.content,
			author: req.pyro._id,
			flame: flameId,
			parent: emberId,
		}).save()
		res.redirect(`/flames/${flameId}`)
	})
}

export {embers}
