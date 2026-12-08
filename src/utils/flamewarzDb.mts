// Mongoose Connection
import mongoose from 'mongoose'
const url = 'mongodb://localhost/flamewarz-db'
mongoose
	.connect(url)
	.then(() => (console.log('Connected successfully to database')))
	.catch((err) => (console.error('MongoDB connection error:', err)))
mongoose.connection.on('error', console.error.bind(console, 'MongoDB connection Error:'))
mongoose.set('debug', true)

const connection = mongoose.connection

export {connection}
