export default (field) => {
	return function () {
		this.populate(field)
	}
}
