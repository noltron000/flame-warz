import mongoose from 'mongoose'
import Autopopulate from '../utilities/autopopulate.mjs'
const Schema = mongoose.Schema

const EmberSchema = new Schema({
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

export default mongoose.model('Ember', EmberSchema)
