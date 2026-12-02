import mongoose, { Document, Schema, Types } from 'mongoose';
import autopopulate from '../utilities/autopopulate';

export interface EmberDocument extends Document {
	content: string;
	embers: Types.Array<Types.ObjectId>;
	author?: Types.ObjectId;
}

const EmberSchema = new Schema<EmberDocument>({
	content: {
		type: String,
		required: true
	},
	embers: [{
		type: Schema.Types.ObjectId,
		ref: 'Ember'
	}],
	author: {
		type: Schema.Types.ObjectId,
		ref: 'Pyro'
	}
});

EmberSchema.pre('findOne', autopopulate('embers'));
EmberSchema.pre('find', autopopulate('embers'));

export default mongoose.model<EmberDocument>('Ember', EmberSchema);
