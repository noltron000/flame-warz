import Ember from '../models/ember.mjs'
import Flare from '../models/flare.mjs'
import Pyro from '../models/pyro.mjs'

export default (app) => {
	app.post('/flares/:flareId/embers/:emberId/jeers', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const ember = await Ember.findById(req.params.emberId)
		if (!ember) return res.status(404).send({error: 'ember not found'})
		ember.jeers.push(req.pyro._id)
		await ember.save()
		res.redirect(`/flares/${req.params.flareId}`)
	})

	// CREATE EMBER
	// TODO: find a way to prevent unauthorized users
	// from accessing this ROUTE or variable URL via Middleware
	// akin to checkAuth in server.mjs
	app.post('/flares/:flareId/embers', async (req, res) => {
		// INSTANTIATE INSTANCE OF EMBER MODEL
		const ember = new Ember(req.body)
		ember.author = req.pyro._id
		await ember.save()
		const flare = await Flare.findById(req.params.flareId)
		flare.embers.unshift(ember)
		await flare.save()
		const pyro = await Pyro.findById(req.pyro._id)
		pyro.embers.unshift(ember)
		await pyro.save()
		res.redirect(`/flares/${req.params.flareId}`)
	})

	// CREATE NESTED EMBER
	// TODO: find a way to prevent unauthorized users
	// from accessing this ROUTE or variable URL via Middleware
	// akin to checkAuth in server.mjs
	app.post('/flares/:flareId/embers/:emberId/replies', async (req, res) => {
		// INSTANTIATE INSTANCE OF EMBER MODEL
		const ember = new Ember(req.body)
		ember.author = req.pyro._id
		await ember.save()
		const parent = await Ember.findById(req.params.emberId)
		parent.embers.unshift(ember)
		await parent.save()
		const pyro = await Pyro.findById(req.pyro._id)
		pyro.embers.unshift(ember)
		await pyro.save()
		res.redirect(`/flares/${req.params.flareId}`)
	})
}
