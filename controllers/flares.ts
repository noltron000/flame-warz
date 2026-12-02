import { Application } from 'express';
import Flare from '../models/flare';
import Pyro from '../models/pyro';
import SubFlame from '../models/subflame';

export default function registerFlareRoutes(app: Application): void {
	app.get('/flares', async (_req, res) => {
		try {
			const flares = await Flare.find({}).populate('author');
			res.render('flares-index', { flares });
		} catch (error) {
			console.error(error);
			res.status(500).send({ error: 'Unable to load flares' });
		}
	});

	app.get('/flares/new', async (_req, res) => {
		try {
			const subflames = await SubFlame.find({});
			res.render('flares-new', { subflames });
		} catch (error) {
			console.error(error);
			res.status(500).send({ error: 'Unable to load subflames' });
		}
	});

	app.post('/flares/new', async (req, res) => {
		if (!req.pyro) {
			res.status(401).send({ error: 'access denied' });
			return;
		}

		try {
			const flare = await new Flare({
				title: req.body.title,
				subflame: req.body.subflame,
				synopsis: req.body.synopsis,
				author: req.pyro._id
			}).save();
			const pyro = await Pyro.findById(flare.author);
			if (!pyro) {
				res.status(404).send({ error: 'Author not found' });
				return;
			}
			pyro.flares.unshift(flare._id);
			await pyro.save();
			res.redirect(`/flares/${flare._id}`);
		} catch (error) {
			console.error(error);
			res.status(500).send({ error: 'Unable to create flare' });
		}
	});

	app.get('/flares/:id', async (req, res) => {
		try {
			const flare = await Flare.findById(req.params.id).populate('author');
			if (!flare) {
				res.status(404).send({ error: 'Flare not found' });
				return;
			}
			res.render('flares-show.hbs', { flare });
		} catch (error) {
			console.error(error);
			res.status(500).send({ error: 'Unable to load flare' });
		}
	});

	app.put('/flares/:id/jeers', async (req, res) => {
		if (!req.pyro) {
			res.status(401).send({ error: 'access denied' });
			return;
		}

		try {
			const flare = await Flare.findById(req.params.id);
			if (!flare) {
				res.status(404).send({ error: 'Flare not found' });
				return;
			}
			flare.voters.push(req.pyro._id);
			flare.rating -= 1;
			await flare.save();
			res.redirect('/');
		} catch (error) {
			console.error(error);
			res.status(500).send({ error: 'Unable to update flare rating' });
		}
	});
}
