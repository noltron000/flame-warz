import mongoose from 'mongoose'
import type {HydratedDocument, Query, Types} from 'mongoose'
import {autopopulate} from '../utils/autopopulate.mts'
const Schema = mongoose.Schema

interface Ember {
	content: string
	embers: Array<Types.ObjectId | HydratedDocument<Ember>>
	flame: Types.ObjectId | string
	parent?: Types.ObjectId | string | null
	author: Types.ObjectId | string
	creation: Date
	jeers: Array<Types.ObjectId | string>
}

const autopopulateAuthor = function (this: Query<unknown, unknown>): void {
	// Keep Pyro.embers' foreign key intact and prevent author lookups from
	// recursively loading embers.
	if ('author' in this.getFilter()) return
	this.populate({path: 'author', options: {middleware: {pre: false}}})
}

const EmberSchema = new Schema<Ember>({
	content: {
		type: String,
		required: true,
	},
	flame: {
		type: Schema.Types.ObjectId,
		ref: 'Flame',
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
	.pre('findOne', autopopulateAuthor)
	.pre('find', autopopulateAuthor)

EmberSchema.virtual('embers', {
	ref: 'Ember',
	localField: '_id',
	foreignField: 'parent',
	options: {sort: {creation: -1, _id: -1}},
})

const Ember = mongoose.model<Ember>('Ember', EmberSchema)

export {Ember}
