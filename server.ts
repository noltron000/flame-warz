import 'dotenv/config';
import bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import express, { RequestHandler } from 'express';
import expressHandlebars from 'express-handlebars';
import jwt from 'jsonwebtoken';
import path from 'path';
import './data/flamewarz-db';
import registerAuthRoutes from './controllers/auth';
import registerEmberRoutes from './controllers/embers';
import registerFlareRoutes from './controllers/flares';
import registerSubFlameRoutes from './controllers/subflames';
import getJwtSecret from './utilities/jwt-secret';

const app = express();
const viewsDirectory = path.resolve(process.cwd(), 'views');

app.use(express.static(path.resolve(process.cwd(), 'static')));
app.engine(
	'.hbs',
	expressHandlebars({
		extname: '.hbs',
		defaultLayout: 'main',
		layoutsDir: path.join(viewsDirectory, 'layouts'),
		partialsDir: path.join(viewsDirectory, 'partials')
	})
);
app.set('view engine', '.hbs');
app.set('views', viewsDirectory);
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(cookieParser());

const checkAuth: RequestHandler = (req, res, next) => {
	const token = req.cookies.nToken as string | undefined;
	req.pyro = null;

	if (token) {
		try {
			const payload = jwt.verify(token, getJwtSecret());
			if (typeof payload !== 'string' && typeof payload._id === 'string') {
				req.pyro = {
					_id: payload._id,
					pyroname: typeof payload.pyroname === 'string' ? payload.pyroname : undefined
				};
			}
		} catch (error) {
			if (!(error instanceof jwt.JsonWebTokenError)) {
				next(error);
				return;
			}
			res.clearCookie('nToken');
		}
	}

	res.locals.authPyro = req.pyro;
	next();
};

const forceNoAuth: RequestHandler = (req, res, next) => {
	if (req.pyro) {
		res.status(401).send({ error: 'access denied' });
		return;
	}
	next();
};

const forceAuth: RequestHandler = (req, res, next) => {
	if (!req.pyro) {
		res.status(401).send({ error: 'access denied' });
		return;
	}
	next();
};

app.use(checkAuth);
app.get(['/login', '/signup'], forceNoAuth);
app.use(['/f/new', '/flares/new', '/flares/:flareId/embers'], forceAuth);

registerSubFlameRoutes(app);
registerFlareRoutes(app);
registerEmberRoutes(app);
registerAuthRoutes(app);

app.get('/', (_req, res) => {
	res.render('home.hbs');
});

const port = Number(process.env.PORT) || 3000;
if (require.main === module) {
	app.listen(port, () => {
		console.log(`FlameWarz listening on http://localhost:${port}/`);
	});
}

export default app;

declare global {
	namespace Express {
		interface Request {
			pyro: { _id: string; pyroname?: string } | null;
		}

		interface Locals {
			authPyro: { _id: string; pyroname?: string } | null;
		}
	}
}
