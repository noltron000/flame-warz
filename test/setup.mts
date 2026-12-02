import mongoose from 'mongoose'
import {randomBytes} from 'node:crypto'

process.env.SECRET = randomBytes(32).toString('hex')

after(async () => {
	await mongoose.disconnect()
})
