const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')
const Autopopulate = require('../utilities/autopopulate')
const Schema = mongoose.Schema

const PyroSchema = new Schema({
	pyroname: {
		type: String,
		required: true,
	},
	email: {
		type: String,
		required: true,
	},
	password: {
		type: String,
		select: false,
	},
	flares: [
		{
			type: Schema.Types.ObjectId,
			ref: 'Flare',
		},
	],
	embers: [
		{
			type: Schema.Types.ObjectId,
			ref: 'Ember',
		},
	],
	creation: {
		type: Date,
	},
	updation: {
		type: Date,
	},
})
	.pre('findOne', Autopopulate('embers'))
	.pre('find', Autopopulate('embers'))

PyroSchema.pre('save', async function () {
	// SET creation AND updation
	const now = new Date()
	this.updation = now

	if (!this.creation) {
		this.creation = now
	}

	// ENCRYPT PASSWORD
	if (this.isModified('password')) {
		this.password = await bcrypt.hash(this.password, 10)
	}
})

// Need to use function to enable this.password to work.
PyroSchema.methods.comparePassword = function (password, done) {
	bcrypt.compare(password, this.password, (err, isMatch) => {
		done(err, isMatch)
	})
}

module.exports = mongoose.model('Pyro', PyroSchema)
