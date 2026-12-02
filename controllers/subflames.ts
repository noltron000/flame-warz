import { Application } from 'express';
import Flare from '../models/flare';
import SubFlame from '../models/subflame';

export default function registerSubFlameRoutes(app: Application): void {
	app.get('/f', async (_req, res) => {
		try {
			const subflames = await SubFlame.find({});
			res.render('subflames-index', { subflames });
		} catch (error) {
			console.error(error);
			res.status(500).send({ error: 'Unable to load subflames' });
		}
	});

	app.get('/f/new', (_req, res) => {
		res.render('subflames-new');
	});

	app.post('/f/new', async (req, res) => {
		try {
			await new SubFlame({
				title: req.body.title,
				synopsis: req.body.synopsis
			}).save();
			res.redirect('/f');
		} catch (error) {
			console.error(error);
			res.status(400).send({ error: 'Unable to create subflame' });
		}
	});

	app.get('/f/:id', async (req, res) => {
		try {
			const subflame = await SubFlame.findById(req.params.id);
			if (!subflame) {
				res.status(404).send({ error: 'Subflame not found' });
				return;
			}
			const flares = await Flare.find({ subflame: req.params.id });
			res.render('subflames-show', { subflame, flare: flares });
		} catch (error) {
			console.error(error);
			res.status(500).send({ error: 'Unable to load subflame' });
		}
	});
}
