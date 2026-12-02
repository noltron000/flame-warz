import mongoose, { Document, Schema } from 'mongoose';

export interface SubFlameDocument extends Document {
	title: string;
	synopsis: string;
	creation?: Date;
	updation?: Date;
}

const SubFlameSchema = new Schema<SubFlameDocument>({
	title: {
		type: String,
		required: true
	},
	synopsis: {
		type: String,
		required: true
	},
	creation: Date,
	updation: Date
});

SubFlameSchema.pre('save', function (next) {
	const now = new Date();
	this.updation = now;
	if (!this.creation) {
		this.creation = now;
	}
	next();
});

export default mongoose.model<SubFlameDocument>('SubFlame', SubFlameSchema);
