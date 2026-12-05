const dateFormatter = new Intl.DateTimeFormat('en-US', {
	dateStyle: 'medium',
	timeZone: 'UTC',
})

const formatDate = (date: Date) => ({
	datetime: date.toISOString(),
	label: dateFormatter.format(date),
})

const getDateMetadata = (creation?: Date, updation?: Date) => ({
	creationDate: creation ? formatDate(creation) : undefined,
	updationDate:
		creation && updation && creation.getTime() !== updation.getTime()
			? formatDate(updation)
			: undefined,
})

export {getDateMetadata}
