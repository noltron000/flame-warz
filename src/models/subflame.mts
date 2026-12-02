import mongoose from 'mongoose'
const Schema = mongoose.Schema

interface SubFlame {
	title: string
	synopsis: string
	creation?: Date
	updation?: Date
}

const SubFlameSchema = new Schema<SubFlame>({
	title: {
		// title of subflame
		type: String,
		required: true,
	},
	synopsis: {
		// synopsis implies a short body text
		type: String,
		required: true,
	},
	creation: {
		// when the subflame was originally created
		type: Date,
	},
	updation: {
		// updation is like creation
		type: Date,
	},
})

SubFlameSchema.pre('save', function () {
	// SET creation AND updation
	const now = new Date()
	this.updation = now

	if (!this.creation) {
		this.creation = now
	}
})

// TODO: Generate a URL-friendly title.

const SubFlame = mongoose.model<SubFlame>('SubFlame', SubFlameSchema)

export {SubFlame}
