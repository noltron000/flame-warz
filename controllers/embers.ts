import { Application } from 'express';
import Ember from '../models/ember';
import Flare from '../models/flare';
import Pyro from '../models/pyro';

export default function registerEmberRoutes(app: Application): void {
	app.post('/flares/:flareId/embers', async (req, res) => {
		if (!req.pyro) {
			res.status(401).send({ error: 'access denied' });
			return;
		}

		try {
			const ember = await new Ember({
				content: req.body.content,
				author: req.pyro._id
			}).save();
			const [flare, pyro] = await Promise.all([
				Flare.findById(req.params.flareId),
				Pyro.findById(req.pyro._id)
			]);
			if (!flare || !pyro) {
				res.status(404).send({ error: 'Flare or author not found' });
				return;
			}
			flare.embers.unshift(ember._id);
			pyro.embers.unshift(ember._id);
			await Promise.all([flare.save(), pyro.save()]);
			res.redirect(`/flares/${req.params.flareId}`);
		} catch (error) {
			console.error(error);
			res.status(500).send({ error: 'Unable to create ember' });
		}
	});

	app.post('/flares/:flareId/embers/:emberId/replies', async (req, res) => {
		if (!req.pyro) {
			res.status(401).send({ error: 'access denied' });
			return;
		}

		try {
			const ember = await new Ember({
				content: req.body.content,
				author: req.pyro._id
			}).save();
			const [parent, pyro] = await Promise.all([
				Ember.findById(req.params.emberId),
				Pyro.findById(req.pyro._id)
			]);
			if (!parent || !pyro) {
				res.status(404).send({ error: 'Ember or author not found' });
				return;
			}
			parent.embers.unshift(ember._id);
			pyro.embers.unshift(ember._id);
			await Promise.all([parent.save(), pyro.save()]);
			res.redirect(`/flares/${req.params.flareId}`);
		} catch (error) {
			console.error(error);
			res.status(500).send({ error: 'Unable to create reply' });
		}
	});
}
