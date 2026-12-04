import mongoose from 'mongoose'
import type {Types} from 'mongoose'
const Schema = mongoose.Schema

interface Bonfire {
	title: string
	description: string
	author: Types.ObjectId | string
	creation?: Date
	updation?: Date
}

const BonfireSchema = new Schema<Bonfire>({
	title: {
		// title of bonfire
		type: String,
		required: true,
	},
	description: {
		type: String,
		required: true,
	},
	author: {
		type: Schema.Types.ObjectId,
		ref: 'Pyro',
		required: true,
	},
	creation: {
		// when the bonfire was originally created
		type: Date,
	},
	updation: {
		// updation is like creation
		type: Date,
	},
})

BonfireSchema.pre('save', function () {
	// SET creation AND updation
	const now = new Date()
	this.updation = now

	if (!this.creation) {
		this.creation = now
	}
})

// TODO: Generate a URL-friendly title.

const Bonfire = mongoose.model<Bonfire>('Bonfire', BonfireSchema)

export {Bonfire}
