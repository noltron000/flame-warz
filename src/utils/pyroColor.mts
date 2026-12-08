const getPyroColor = (pyroname: string): string => {
	let hash = 0
	for (let index = 0; index < pyroname.length; index++) {
		hash = (hash * 31 + pyroname.charCodeAt(index)) >>> 0
	}

	return `hsl(${hash % 360}, 60%, 28%)`
}

export {getPyroColor}
