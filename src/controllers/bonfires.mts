import type {Express} from 'express'
import {join} from 'node:path'
import {Bonfire} from '../models/bonfire.mts'
import {Flame} from '../models/flame.mts'
import {Pyro} from '../models/pyro.mts'
import {loadFlameData} from './utils/flameData.mts'
import {getDateMetadata} from '../utils/dateFormatting.mts'

const bonfires = (app: Express): void => {
	// GET: INDEX BONFIRES PAGE
	app.get('/bonfires', async (req, res) => {
		const bonfires = await Bonfire.aggregate([
			{
				$lookup: {
					from: Flame.collection.name,
					let: {bonfireId: {$toString: '$_id'}},
					pipeline: [
						{$match: {$expr: {$eq: ['$bonfire', '$$bonfireId']}}},
						{$sort: {creation: -1, _id: -1}},
						{$limit: 3},
						{$project: {title: 1}},
					],
					as: 'flames',
				},
			},
			{
				$lookup: {
					from: Flame.collection.name,
					let: {bonfireId: {$toString: '$_id'}},
					pipeline: [
						{$match: {$expr: {$eq: ['$bonfire', '$$bonfireId']}}},
						{$count: 'count'},
					],
					as: 'flameCount',
				},
			},
			{
				$set: {
					flameCount: {
						$ifNull: [{$arrayElemAt: ['$flameCount.count', 0]}, 0],
					},
				},
			},
			{
				$lookup: {
					from: Pyro.collection.name,
					let: {authorId: '$author'},
					pipeline: [
						{$match: {$expr: {$eq: ['$_id', '$$authorId']}}},
						{$project: {pyroname: 1}},
					],
					as: 'author',
				},
			},
			{
				$unwind: {
					path: '$author',
					preserveNullAndEmptyArrays: true,
				},
			},
		])
		const bonfireCards = bonfires.map((bonfire) => ({
			...bonfire,
			...getDateMetadata(bonfire.creation, bonfire.updation),
		}))
		res.render(join('bonfires', 'index'), {bonfires: bonfireCards})
	})

	// GET: NEW BONFIRE FORM
	app.get('/bonfires/new', (req, res) => {
		res.render(join('bonfires', 'new'))
	})

	// POST: CREATE BONFIRE
	app.post('/bonfires/new', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const bonfire = new Bonfire(req.body)
		bonfire.author = req.pyro._id
		await bonfire.save()
		res.redirect('/bonfires')
	})

	// GET: SINGLE BONFIRE PAGE
	app.get('/bonfires/:id', async (req, res) => {
		const bonfire = await Bonfire.findById(req.params.id).populate('author').lean()
		if (!bonfire) return res.status(404).send({error: 'bonfire not found'})
		const flames = await Flame.find({bonfire: req.params.id}).populate('author').lean()
		const flameCards = await loadFlameData(flames)
		res.render(join('bonfires', 'show'), {
			bonfire: {
				...bonfire,
				...getDateMetadata(bonfire.creation, bonfire.updation),
				flameCount: flames.length,
			},
			flames: flameCards,
		})
	})

	// GET: EDIT BONFIRE FORM
	app.get('/bonfires/:id/edit', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const bonfire = await Bonfire.findById(req.params.id).lean()
		if (!bonfire) return res.status(404).send({error: 'bonfire not found'})
		res.render(join('bonfires', 'edit'), {bonfire})
	})

	// POST: EDIT BONFIRE
	app.post('/bonfires/:id/edit', async (req, res) => {
		if (!req.pyro) return res.status(401).send({error: 'access denied'})
		const bonfire = await Bonfire.findByIdAndUpdate(
			req.params.id,
			{title: req.body.title, description: req.body.description},
			{runValidators: true},
		)
		if (!bonfire) return res.status(404).send({error: 'bonfire not found'})
		res.redirect(`/bonfires/${bonfire.id}`)
	})
}

export {bonfires}
