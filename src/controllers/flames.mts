import type {Express} from 'express'
import {isValidObjectId} from 'mongoose'
import {join} from 'node:path'
import {Bonfire} from '../models/bonfire.mts'
import {Flame} from '../models/flame.mts'
import {Pyro} from '../models/pyro.mts'

const flames = (app: Express): void => {
	app.get('/flames', async (req, res) => {
		// Obtain all flames from the database.
		const flames = await Flame.find({}).populate('author').lean()

		// Obtain unique bonfire ids used in these flames, and filter out invalid ones.
		let bonfireIds = flames.map((flame) => (flame.bonfire))
		bonfireIds = [...new Set(bonfireIds)].filter(isValidObjectId)

		// Obtain used bonfires from the database.
		const bonfires = await Bonfire.find({_id: {$in: bonfireIds}}, 'title').lean()

		// Obtain a map of bonfire titles by their id.
		const titles = new Map()
		bonfires.forEach((bonfire) => {
			const id = String(bonfire._id)
			const title = bonfire.title
			titles.set(id, title)
		})

		const flameCards = flames.map((flame) => {
			const bonfireTitle = titles.get(flame.bonfire.toLowerCase())
			const jeerCount = flame.jeers?.length ?? 0
			const emberCount = 0  // TODO: Count all embers, including replies.

			return {
				...flame,
				bonfireTitle,
				emberCount,
				jeerCount,
			}
		})

		res.render(join('flames', 'index'), {flames: flameCards})
	})

	app.get('/flames/new', async (req, res) => {
		const bonfires = await Bonfire.find({}).lean()
		const choices = bonfires.map((bonfire) => ({
			_id: bonfire._id,
			title: bonfire.title,
			selected:
				typeof req.query.bonfire === 'string' &&
				String(bonfire._id) === req.query.bonfire,
		}))
		res.render(join('flames', 'new'), {
			bonfires: choices,
			selectedBonfire: choices.some((bonfire) => bonfire.selected),
		})
	})

	app.post('/flames/new', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const flame = new Flame(req.body)
		flame.author = req.pyro._id
		await flame.save()
		const pyro = await Pyro.findById(flame.author)
		if (!pyro) return res.status(404).send({error: 'pyro not found'})
		pyro.flames.unshift(flame)
		await pyro.save()
		res.redirect(`/flames/${flame._id}`)
	})

	app.get('/flames/:id', async (req, res) => {
		if (!isValidObjectId(req.params.id)) {
			return res.status(404).send({error: 'flame not found'})
		}
		const flame = await Flame.findById(req.params.id).populate('author').lean()
		if (!flame) return res.status(404).send({error: 'flame not found'})
		res.render(join('flames', 'show.hbs'), {flame})
	})

	app.post('/flames/:flameId/jeers', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const flame = await Flame.findById(req.params.flameId)
		if (!flame) return res.status(404).send({error: 'flame not found'})
		flame.jeers.push(req.pyro._id)
		await flame.save()
		res.redirect(`/flames/${flame.id}`)
	})
}

export {flames}
