import type {Query} from 'mongoose'

export const autopopulate = (field: string) => {
	return function (this: Query<unknown, unknown>): void {
		this.populate(field)
	}
}
