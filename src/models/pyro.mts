import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import type {HydratedDocument, Model, Types} from 'mongoose'
import {autopopulate} from '../utils/autopopulate.mts'
import type {Ember} from './ember.mts'
import type {Flame} from './flame.mts'
const Schema = mongoose.Schema
interface Pyro {
	pyroname: string
	email: string
	password?: string
	flames: Array<Types.ObjectId | HydratedDocument<Flame>>
	embers: Array<Types.ObjectId | HydratedDocument<Ember>>
	creation?: Date
	updation?: Date
}

interface PyroMethods {
	comparePassword(password: string): Promise<boolean>
}

type PyroModel = Model<Pyro, {}, PyroMethods>

const PyroSchema = new Schema<Pyro, PyroModel, PyroMethods>({
	pyroname: {
		type: String,
		required: true,
		unique: true,
	},
	email: {
		type: String,
		required: true,
	},
	password: {
		type: String,
		required: true,
		select: false,
	},
	flames: [
		{
			type: Schema.Types.ObjectId,
			ref: 'Flame',
		},
	],
	creation: {
		type: Date,
	},
	updation: {
		type: Date,
	},
})
	.pre('findOne', autopopulate('embers'))
	.pre('find', autopopulate('embers'))

PyroSchema.virtual('embers', {
	ref: 'Ember',
	localField: '_id',
	foreignField: 'author',
	options: {sort: {creation: -1, _id: -1}},
})

PyroSchema.pre('save', async function () {
	// SET creation AND updation
	const now = new Date()
	this.updation = now

	if (!this.creation) {
		this.creation = now
	}

	// ENCRYPT PASSWORD
	if (this.isModified('password') && typeof this.password === 'string') {
		this.password = await bcrypt.hash(this.password, 10)
	}
})

PyroSchema.methods.comparePassword = function (password) {
	return typeof this.password === 'string'
		? bcrypt.compare(password, this.password)
		: Promise.resolve(false)
}

const Pyro = mongoose.model<Pyro, PyroModel>('Pyro', PyroSchema)

export {Pyro}
