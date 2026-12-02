import mongoose from 'mongoose';

const databaseUrl = process.env.MONGODB_URI || 'mongodb://localhost/flamewarz-db';

mongoose.connect(databaseUrl, { useNewUrlParser: true, useUnifiedTopology: true })
	.then(() => console.log('Connected successfully to database'))
	.catch((error: Error) => console.error('MongoDB connection error:', error));

mongoose.set('debug', true);

export default mongoose.connection;
