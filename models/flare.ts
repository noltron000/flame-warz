import mongoose, { Document, Schema, Types } from 'mongoose';
import autopopulate from '../utilities/autopopulate';

export interface FlareDocument extends Document {
	title: string;
	subflame: string;
	synopsis: string;
	embers: Types.Array<Types.ObjectId>;
	author: Types.ObjectId;
	creation?: Date;
	updation?: Date;
	rating: number;
	voters: Types.Array<Types.ObjectId>;
}

const FlareSchema = new Schema<FlareDocument>({
	title: {
		type: String,
		required: true
	},
	subflame: {
		type: String,
		required: true
	},
	synopsis: {
		type: String,
		required: true
	},
	embers: [{
		type: Schema.Types.ObjectId,
		ref: 'Ember'
	}],
	author: {
		type: Schema.Types.ObjectId,
		ref: 'Pyro',
		required: true
	},
	creation: Date,
	updation: Date,
	rating: {
		type: Number,
		default: 0
	},
	voters: [{
		type: Schema.Types.ObjectId,
		ref: 'Pyro'
	}]
});

FlareSchema.pre('findOne', autopopulate('embers'));
FlareSchema.pre('find', autopopulate('embers'));
FlareSchema.pre('save', function (next) {
	const now = new Date();
	this.updation = now;
	if (!this.creation) {
		this.creation = now;
	}
	next();
});

export default mongoose.model<FlareDocument>('Flare', FlareSchema);
