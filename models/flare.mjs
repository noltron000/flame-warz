import mongoose from 'mongoose'
import Autopopulate from '../utilities/autopopulate.mjs'
import './ember.mjs'
const Schema = mongoose.Schema

const FlareSchema = new Schema({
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
	embers: [
		{
			type: Schema.Types.ObjectId,
			ref: 'Ember',
		},
	],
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
	.pre('findOne', Autopopulate('embers'))
	.pre('find', Autopopulate('embers'))

FlareSchema.pre('save', function () {
	// SET createdAt AND updatedAt
	const now = new Date()
	this.updation = now

	if (!this.creation) {
		this.creation = now
	}
})

export default mongoose.model('Flare', FlareSchema)
