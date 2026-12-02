import chai from 'chai';
import Flare from '../models/flare';

describe('Flare model', () => {
	it('requires a title, subflame, synopsis, and author', () => {
		const flare = new Flare({});
		const error = flare.validateSync();
		chai.expect(error?.errors.title).to.exist;
		chai.expect(error?.errors.subflame).to.exist;
		chai.expect(error?.errors.synopsis).to.exist;
		chai.expect(error?.errors.author).to.exist;
	});
});
