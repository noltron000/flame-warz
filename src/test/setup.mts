import mongoose from 'mongoose'
import {randomBytes} from 'node:crypto'
import {mock} from 'node:test'

process.env.SECRET = randomBytes(32).toString('hex')
mongoose.set('autoIndex', false)
mongoose.set('autoCreate', false)

afterEach(() => (mock.reset()))
after(async () => {
	await mongoose.disconnect()
})
