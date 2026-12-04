import mongoose from 'mongoose'
import type {HydratedDocument, Query, Types} from 'mongoose'
import {autopopulate} from '../utils/autopopulate.mts'
import {getDateMetadata} from '../utils/dateFormatting.mts'
const Schema = mongoose.Schema

interface Ember {
	content: string
	embers: Array<Types.ObjectId | HydratedDocument<Ember>>
	flame: Types.ObjectId | string
	parent?: Types.ObjectId | string | null
	author: Types.ObjectId | string
	creation: Date
	updation?: Date
	jeers: Array<Types.ObjectId | string>
}

const autopopulateAuthor = function (this: Query<unknown, unknown>): void {
	// Keep Pyro.embers' foreign key intact and prevent author lookups from
	// recursively loading embers.
	if ('author' in this.getFilter()) return
	this.populate({path: 'author', options: {middleware: {pre: false}}})
}

const EmberSchema = new Schema<Ember>(
	{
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
			required: true,
		},
		updation: {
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
	.pre('findOne', autopopulateAuthor)
	.pre('find', autopopulateAuthor)

EmberSchema.pre('validate', function () {
	const now = new Date()
	if (!this.creation) this.creation = now
	if (!this.updation) this.updation = this.creation
})

EmberSchema.virtual('embers', {
	ref: 'Ember',
	localField: '_id',
	foreignField: 'parent',
	options: {sort: {creation: -1, _id: -1}},
})

const Ember = mongoose.model<Ember>('Ember', EmberSchema)

const formatEmberDates = (ember: unknown): unknown => {
	if (typeof ember !== 'object' || ember === null || !('content' in ember)) return ember

	const creation =
		'creation' in ember && ember.creation instanceof Date ? ember.creation : undefined
	const updation =
		'updation' in ember && ember.updation instanceof Date ? ember.updation : undefined
	const embers =
		'embers' in ember && Array.isArray(ember.embers)
			? ember.embers.map(formatEmberDates)
			: undefined

	return {
		...ember,
		...getDateMetadata(creation, updation),
		...(embers ? {embers} : {}),
	}
}

export {Ember, formatEmberDates}
