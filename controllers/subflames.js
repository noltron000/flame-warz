const SubFlame = require('../models/subflame')
const Flare = require('../models/flare')

module.exports = (app) => {
	// INDEX all subflames
	app.get('/f', (req, res) => {
		SubFlame.find({})
			.lean()
			.then((subflames) => {
				res.render('subflames-index', {
					subflames,
				})
			})
			.catch((err) => {
				console.log(err.message)
			})
	})

	// NEW subflames form
	app.get('/f/new', (req, res) => {
		res.render('subflames-new')
	})

	// CREATE subflames
	app.post('/f/new', (req, res, next) => {
		// instantiate instance of subflame model
		const subflame = new SubFlame(req.body)
		// save instance of subflame model to db
		subflame.save().then(() => res.redirect('/f')).catch(next)
	})

	// SHOW single subflame
	app.get('/f/:id', (req, res, next) => {
		// look up subflame
		SubFlame.findById(req.params.id)
			.lean()
			.then((subflame) => {
				return Flare.find({subflame: req.params.id})
					.lean()
					.then((flare) => {
						res.render('subflames-show', {
							subflame: subflame,
							flare: flare,
						})
					})
			})
			.catch(next)
	})

	app.get('/f/:id/edit', (req, res, next) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		SubFlame.findById(req.params.id)
			.lean()
			.then((subflame) => {
				if (!subflame) return res.status(404).send({error: 'subflame not found'})
				res.render('subflames-edit', {subflame})
			})
			.catch(next)
	})

	app.post('/f/:id/edit', (req, res, next) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		SubFlame.findByIdAndUpdate(
			req.params.id,
			{title: req.body.title, synopsis: req.body.synopsis},
			{runValidators: true},
		)
			.then((subflame) => {
				if (!subflame) return res.status(404).send({error: 'subflame not found'})
				res.redirect('/f/' + subflame.id)
			})
			.catch(next)
	})

	// DELETE subflame
	app.get('/f/:id', (req, res) => {})
}
