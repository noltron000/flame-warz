import mongoose from 'mongoose'
import type {HydratedDocument, Types} from 'mongoose'
import {autopopulate} from '../utils/autopopulate.mts'
import type {Ember} from './ember.mts'
import './ember.mts'
const Schema = mongoose.Schema

interface Flare {
	title: string
	subflame: string
	synopsis: string
	embers: Array<Types.ObjectId | HydratedDocument<Ember>>
	author: Types.ObjectId | string
	creation?: Date
	updation?: Date
	jeers: Array<Types.ObjectId | string>
}

const FlareSchema = new Schema<Flare>({
	title: {
		type: String,
		required: true,
	},
	subflame: {
		type: String,
		required: true,
	},
	synopsis: {
		type: String,
		required: true,
	},
	author: {
		type: Schema.Types.ObjectId,
		ref: 'Pyro',
		required: true,
	},
	creation: {
		// when the flare was originally created
		type: Date,
	},
	updation: {
		// updation is like creation
		type: Date,
	},
	jeers: [
		{
			type: Schema.Types.ObjectId,
			ref: 'Pyro',
		},
	],
})
	.pre('findOne', autopopulate('embers'))
	.pre('find', autopopulate('embers'))

FlareSchema.virtual('embers', {
	ref: 'Ember',
	localField: '_id',
	foreignField: 'flare',
	match: {parent: null},
	options: {sort: {creation: -1, _id: -1}},
})

FlareSchema.pre('save', function () {
	// SET createdAt AND updatedAt
	const now = new Date()
	this.updation = now

	if (!this.creation) {
		this.creation = now
	}
})

const Flare = mongoose.model<Flare>('Flare', FlareSchema)

export {Flare}
