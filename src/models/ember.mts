import mongoose from 'mongoose'
import type {HydratedDocument, Types} from 'mongoose'
import {autopopulate} from '../utils/autopopulate.mts'
const Schema = mongoose.Schema

interface Ember {
	content: string
	embers: Array<Types.ObjectId | HydratedDocument<Ember>>
	flare: Types.ObjectId | string
	parent?: Types.ObjectId | string | null
	author: Types.ObjectId | string
	creation: Date
	jeers: Array<Types.ObjectId | string>
}

const EmberSchema = new Schema<Ember>({
	content: {
		type: String,
		required: true,
	},
	flare: {
		type: Schema.Types.ObjectId,
		ref: 'Flare',
		required: true,
		index: true,
	},
	parent: {
		type: Schema.Types.ObjectId,
		ref: 'Ember',
		default: null,
		index: true,
	},
	author: {
		type: Schema.Types.ObjectId,
		ref: 'Pyro',
		required: true,
		index: true,
	},
	creation: {
		type: Date,
		default: Date.now,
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

EmberSchema.virtual('embers', {
	ref: 'Ember',
	localField: '_id',
	foreignField: 'parent',
	options: {sort: {creation: -1, _id: -1}},
})

const Ember = mongoose.model<Ember>('Ember', EmberSchema)

export {Ember}
