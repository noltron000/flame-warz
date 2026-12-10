// Mongoose Connection
import mongoose from 'mongoose'
const url = process.env.MONGODB_URI ?? 'mongodb://localhost/flamewarz-db'
const connect = async () => {
	try {
		await mongoose.connect(url)
		console.log('Connected successfully to database')
	} catch (error) {
		console.error('MongoDB connection error:', error)
	}
}

void connect()
mongoose.connection.on('error', console.error.bind(console, 'MongoDB connection Error:'))
mongoose.set('debug', true)

const connection = mongoose.connection

export {connection}
