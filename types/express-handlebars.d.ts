declare module 'express-handlebars' {
	import { Engine } from 'express-serve-static-core';

	interface HandlebarsOptions {
		extname?: string;
		defaultLayout?: string;
		layoutsDir?: string;
		partialsDir?: string;
	}

	function expressHandlebars(options?: HandlebarsOptions): Engine;

	export = expressHandlebars;
}
