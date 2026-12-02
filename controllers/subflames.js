const SubFlame = require('../models/subflame');
const Flare = require('../models/flare');

module.exports = (app) => {
	// INDEX all subflames
	app.get('/f', (req, res) => {
		SubFlame
			.find({})
			.then(subflames => {
				res.render('subflames-index', {
					subflames
				});
			})
			.catch(err => {
				console.log(err.message);
			});
	})

	// NEW subflames form
	app.get('/f/new', (req, res) => {
		res.render('subflames-new')
	})

	// CREATE subflames
	app.post('/f/new', (req, res) => {
		// instantiate instance of subflame model
		const subflame = new SubFlame(req.body);
		// save instance of subflame model to db
		// console.log(req.body);
		subflame
			.save((err, subflame) => {
				console.log(err);
				// console.log(subflame);
				res.redirect('/f');
			});
	});

	// SHOW single subflame
	app.get('/f/:id', (req, res) => {
		// look up subflame
		SubFlame.findById(req.params.id)
			.then(subflame => {
				Flare.find({ subflame: req.params.id })
					.then(flare => {
						res.render('subflames-show', {
							subflame: subflame,
							flare: flare
						});
					});
			})
			.catch(err => {
				console.log(err.message);
			});
	});

	app.get('/f/:id/edit', (req, res, next) => {
		if (!req.pyro) return res.status(401).send({ error: 'access denied' });
		SubFlame.findById(req.params.id)
			.then(subflame => {
				if (!subflame) return res.status(404).send({ error: 'subflame not found' });
				res.render('subflames-edit', { subflame });
			})
			.catch(next);
	});

	app.post('/f/:id/edit', (req, res, next) => {
		if (!req.pyro) return res.status(401).send({ error: 'access denied' });
		SubFlame.findByIdAndUpdate(
			req.params.id,
			{ title: req.body.title, synopsis: req.body.synopsis },
			{ runValidators: true }
		)
			.then(subflame => {
				if (!subflame) return res.status(404).send({ error: 'subflame not found' });
				res.redirect('/f/' + subflame.id);
			})
			.catch(next);
	});

	// DELETE subflame
	app.get('/f/:id', (req, res) => {
	})
};