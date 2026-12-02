import mongoose from 'mongoose'
import {randomBytes} from 'node:crypto'

process.env.SECRET = randomBytes(32).toString('hex')
mongoose.set('autoIndex', false)
mongoose.set('autoCreate', false)

after(async () => {
	await mongoose.disconnect()
})
