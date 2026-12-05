import mongoose from 'mongoose'
import type {HydratedDocument, Types} from 'mongoose'
import {autopopulate} from '../utils/autopopulate.mts'
import type {Ember} from './ember.mts'
import './ember.mts'
const Schema = mongoose.Schema

interface Flame {
	title: string
	bonfire: string
	body: string
	embers: Array<Types.ObjectId | HydratedDocument<Ember>>
	author: Types.ObjectId | string
	creation: Date
	updation?: Date
	jeers: Array<Types.ObjectId | string>
}

const FlameSchema = new Schema<Flame>(
	{
		title: {
			type: String,
			required: true,
		},
		bonfire: {
			type: String,
			required: true,
		},
		body: {
			type: String,
			required: true,
		},
		author: {
			type: Schema.Types.ObjectId,
			ref: 'Pyro',
			required: true,
		},
		creation: {
			// when the flame was originally created
			type: Date,
			required: true,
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
	},
	{
		timestamps: {createdAt: 'creation', updatedAt: 'updation'},
	},
)
	.pre('findOne', autopopulate('embers'))
	.pre('find', autopopulate('embers'))

FlameSchema.virtual('embers', {
	ref: 'Ember',
	localField: '_id',
	foreignField: 'flame',
	match: {parent: null},
	options: {sort: {creation: -1, _id: -1}},
})

FlameSchema.pre('validate', function () {
	const now = new Date()
	if (!this.creation) {
		this.creation = now
	}
	if (!this.updation) {
		this.updation = this.creation
	}
})

const Flame = mongoose.model<Flame>('Flame', FlameSchema)

export {Flame}
