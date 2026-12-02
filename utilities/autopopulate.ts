import { Query } from 'mongoose';

export default function autopopulate(field: string): (this: Query<unknown, unknown>) => void {
	return function (this: Query<unknown, unknown>): void {
		this.populate(field);
	};
}
