import type {Query} from 'mongoose'

const autopopulate = (field: string) => {
	return function (this: Query<unknown, unknown>): void {
		this.populate(field)
	}
}

export {autopopulate}
