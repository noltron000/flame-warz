import chai from 'chai';
import Ember from '../models/ember';

describe('Ember model', () => {
	it('requires content', () => {
		const ember = new Ember({});
		const error = ember.validateSync();
		chai.expect(error?.errors.content).to.exist;
	});
});
