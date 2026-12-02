const createError = require('http-errors');
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const session = require('express-session');

const indexRouter = require('./routes/index');
const usersRouter = require('./routes/users');
const rooms = require('./routes/rooms');

const app = express();
const sessionSecret = process.env.BLUEDIT_SESSION_SECRET;
const sessionMiddleware = sessionSecret && session({
	secret: sessionSecret,
	cookie: { maxAge: 3600000, path: '/bluedit' },
	resave: true,
	saveUninitialized: true
});

app.use((req, res, next) => {
	if (!sessionMiddleware) {
		return next(new Error('BLUEDIT_SESSION_SECRET must be set'));
	}
	return sessionMiddleware(req, res, next);
});

app.set('views', path.join(__dirname, 'views'));
app.engine('hbs', require('hbs').__express);
app.set('view engine', 'hbs');

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', indexRouter);
app.use('/users', usersRouter);
app.use('/rooms', rooms);

app.use(function (req, res, next) {
	next(createError(404));
});

app.use(function (err, req, res, next) {
	res.locals.message = err.message;
	res.locals.error = req.app.get('env') === 'development' ? err : {};
	res.status(err.status || 500);
	res.render('error');
});

module.exports = app;
