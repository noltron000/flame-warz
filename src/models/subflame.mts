import mongoose from 'mongoose'
import type {Types} from 'mongoose'
const Schema = mongoose.Schema

export interface SubFlame {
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

// // Generate a URL Friendly Title
// let string = this.title.toLowerCase();
// let newString = '';
// const alphabet = 'abcdefghijklmnopqrstuvwxyz-1234567890';

// for (let char = 0; char <= string.length; char += 1) {
// 	// loop through the string
// 	if (alphabet.includes(char)) {
// 		// check if it is a letter number or hyphen
// 		//	 if so, add char to newString
// 		newString += char;
// 	} else if (' _'.includes(char)) {
// 		// else, check if it is a space or underscore
// 		//	 if so, add hyphen to newString
// 		newString += '-';
// 	}
// 	// else, drop character by not appending it
// } // slug
// this.urlFriendlyTitle = newString;

export const SubFlame = mongoose.model<SubFlame>('SubFlame', SubFlameSchema)
