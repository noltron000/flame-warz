import mongoose from 'mongoose'
import type {HydratedDocument, Types} from 'mongoose'
import Autopopulate from '../utilities/autopopulate.mts'
const Schema = mongoose.Schema

export interface Ember {
	content: string
	embers: Array<Types.ObjectId | HydratedDocument<Ember>>
	author?: Types.ObjectId | string
	jeers: Array<Types.ObjectId | string>
}

const EmberSchema = new Schema<Ember>({
	content: {
		type: String,
		required: true,
	},
	embers: [
		{
			type: Schema.Types.ObjectId,
			ref: 'Ember',
		},
	],
	author: {
		type: Schema.Types.ObjectId,
		ref: 'Pyro',
	},
	jeers: [
		{
			type: Schema.Types.ObjectId,
			ref: 'Pyro',
		},
	],
})
	.pre('findOne', Autopopulate('embers'))
	.pre('find', Autopopulate('embers'))

export default mongoose.model<Ember>('Ember', EmberSchema)
