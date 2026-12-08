import {isValidObjectId} from 'mongoose'
import {Bonfire} from '../../models/bonfire.mts'
import {formatEmberDates} from '../../models/ember.mts'
import {getDateMetadata} from '../../utils/dateFormatting.mts'

const loadFlameData = async <
	T extends {
		bonfire: string
		jeers?: unknown[]
		creation?: Date
		updation?: Date
		embers?: unknown[]
	},
>(
	flames: T[],
) => {
	// Obtain unique bonfire ids used in these flames, and filter out invalid ones.
	let bonfireIds = flames.map((flame) => (flame.bonfire))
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
		const jeerCount = flame.jeers?.length ?? 0

		const emberCount = 0 // TODO: Count all embers, including replies.
		const embers = flame.embers?.map(formatEmberDates)

		const bonfireId = flame.bonfire.toLowerCase()
		const bonfireTitle = titles.get(bonfireId)

		let bonfire = undefined
		if (bonfireId != null && bonfireTitle  != null) {
			bonfire = {
				id: bonfireId,
				title: bonfireTitle,
			}
		}

		return {
			...flame,
			jeerCount,
			bonfire,
			embers,
			emberCount,
			...getDateMetadata(flame.creation, flame.updation),
		}
	})
}

export {loadFlameData}
