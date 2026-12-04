import {isValidObjectId} from 'mongoose'
import {Bonfire} from '../../models/bonfire.mts'

const dateFormatter = new Intl.DateTimeFormat('en-US', {
	dateStyle: 'medium',
	timeZone: 'UTC',
})

const formatDate = (date: Date) => ({
	datetime: date.toISOString(),
	label: dateFormatter.format(date),
})

const loadFlameData = async <
	T extends {
		bonfire: string
		jeers?: unknown[]
		creation?: Date
		updation?: Date
	},
>(
	flames: T[],
) => {
	// Obtain unique bonfire ids used in these flames, and filter out invalid ones.
	let bonfireIds = flames.map((flame) => flame.bonfire)
	bonfireIds = [...new Set(bonfireIds)].filter(isValidObjectId)

	// Obtain used bonfires from the database.
	const bonfires = await Bonfire.find({_id: {$in: bonfireIds}}, 'title').lean()

	// Obtain a map of bonfire titles by their id.
	const titles = new Map<string, string>()
	bonfires.forEach((bonfire) => {
		const id = String(bonfire._id)
		const title = bonfire.title
		titles.set(id, title)
	})

	return flames.map((flame) => {
		const bonfireTitle = titles.get(flame.bonfire.toLowerCase())
		const jeerCount = flame.jeers?.length ?? 0
		const emberCount = 0 // TODO: Count all embers, including replies.
		const creationDate = flame.creation ? formatDate(flame.creation) : undefined
		const updationDate =
			flame.creation &&
			flame.updation &&
			flame.creation.getTime() !== flame.updation.getTime()
				? formatDate(flame.updation)
				: undefined

		return {
			...flame,
			bonfireTitle,
			emberCount,
			jeerCount,
			creationDate,
			updationDate,
		}
	})
}

export {loadFlameData}
