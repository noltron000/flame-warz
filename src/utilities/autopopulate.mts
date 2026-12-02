import type {Query} from 'mongoose'

export default (field: string) => {
	return function (this: Query<unknown, unknown>): void {
		this.populate(field)
	}
}
