const SubFlame = require('../models/subflame')
const Flare = require('../models/flare')
const Pyro = require('../models/pyro')

module.exports = (app) => {
	// INDEX all flares
	app.get('/flares', (req, res) => {
		Flare.find({})
			.populate('author')
			.lean()
			.then((flares) => {
				res.render('flares-index', {flares})
			})
			.catch((err) => {
				console.log(err.message)
			})
	})

	// NEW flares form
	app.get('/flares/new', (req, res, next) => {
		SubFlame.find({})
			.lean()
			.then((subflames) => {
				const choices = subflames.map((subflame) => ({
					_id: subflame._id,
					title: subflame.title,
					selected: String(subflame._id) === req.query.subflame,
				}))
				res.render('flares-new', {
					subflames: choices,
					selectedSubflame: choices.some((subflame) => subflame.selected),
				})
			})
			.catch(next)
	})

	// CREATE flares
	app.post('/flares/new', (req, res) => {
		// INSTANTIATE INSTANCE OF FLARE MODEL
		const flare = new Flare(req.body)
		flare.author = req.pyro._id
		// SAVE INSTANCE OF EMBER MODEL TO DB
		flare
			.save()
			.then((flare) => {
				return Pyro.findById(flare.author)
			})
			.then((pyro) => {
				pyro.flares.unshift(flare)
				pyro.save()
				// REDIRECT TO THE NEW POST
				res.redirect('/flares/' + flare._id)
			})
			.catch((err) => {
				console.log(err.message)
			})
	})

	// SHOW single flare
	app.get('/flares/:id', function (req, res) {
		// LOOK UP THE POST
		Flare.findById(req.params.id)
			.populate('author')
			.lean()
			// .populate('embers')
			.then((flare) => {
				res.render('flares-show.hbs', {flare})
			})
			.catch((err) => {
				console.log(err.message)
			})
	})

	// EDIT flare form
	// TODO
	app.get('/flares/:id', (req, res) => {
		res.render('flares-edit')
	})

	// UPDATE flare
	// TODO
	app.get('/flares/:id', (req, res) => {})

	app.post('/flares/:flareId/jeers', (req, res, next) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		Flare.findById(req.params.flareId)
			.then((flare) => {
				if (!flare) return res.status(404).send({error: 'flare not found'})
				flare.jeers.push(req.pyro._id)
				return flare.save().then(() => res.redirect('/flares/' + flare.id))
			})
			.catch(next)
	})

	// DELETE flare
	// TODO
	app.get('/flares/:id', (req, res) => {})
}
