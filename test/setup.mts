import mongoose from 'mongoose'

after(async () => {
	await mongoose.disconnect()
})
