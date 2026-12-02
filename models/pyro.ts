import bcrypt from 'bcryptjs';
import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import autopopulate from '../utilities/autopopulate';

export interface PyroDocument extends Document {
	pyroname: string;
	email: string;
	password: string;
	flares: Types.Array<Types.ObjectId>;
	embers: Types.Array<Types.ObjectId>;
	creation?: Date;
	updation?: Date;
	comparePassword(password: string): Promise<boolean>;
}

const PyroSchema = new Schema<PyroDocument>({
	pyroname: {
		type: String,
		required: true
	},
	email: {
		type: String,
		required: true
	},
	password: {
		type: String,
		required: true,
		select: false
	},
	flares: [{
		type: Schema.Types.ObjectId,
		ref: 'Flare'
	}],
	embers: [{
		type: Schema.Types.ObjectId,
		ref: 'Ember'
	}],
	creation: Date,
	updation: Date
});

PyroSchema.pre('findOne', autopopulate('embers'));
PyroSchema.pre('find', autopopulate('embers'));
PyroSchema.pre('save', async function (next) {
	const now = new Date();
	this.updation = now;
	if (!this.creation) {
		this.creation = now;
	}
	if (this.isModified('password')) {
		this.password = await bcrypt.hash(this.password, 10);
	}
	next();
});

PyroSchema.methods.comparePassword = function (
	this: PyroDocument,
	password: string
): Promise<boolean> {
	return bcrypt.compare(password, this.password);
};

interface PyroModel extends Model<PyroDocument> {}

export default mongoose.model<PyroDocument, PyroModel>('Pyro', PyroSchema);
