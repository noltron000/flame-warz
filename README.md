[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE.md)

# BEW-1-2_reddit-clone
Reddit Clone is a project in Make School's Backend 1-2. By utilizing relationships, a large variety of tasks can be implemented. This can be cloned and transformed into other websites that might use a similar routing system.

See the tutorial: <a href='https://makeschool.org/mediabook/oa/tutorials/makereddit'>Make School</a>

The project combines FlameWarz and Bluedit using the FlameWarz Pyro, Bonfire,
Flame, and Ember resources. Existing Bluedit collections are not migrated.
Flames and embers can receive jeers.
Requires Node.js 22.23.5 or newer, Yarn 1.22.22, and a local MongoDB server. Install dependencies
with `yarn install --frozen-lockfile`. Copy `.env.example` to `.env` and set `SECRET` to a unique random
value of at least 32 bytes, or set it in the process environment. For example, generate
a value locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
Never commit or share the value. Process environment values take precedence over `.env`.
Run `yarn start` to compile the TypeScript server and start it. Rotating `SECRET` signs
out existing Pyros; update it in every running environment and restart the app.
The build type-checks both the server and tests. Run `yarn test` to compile and execute
the integration tests. The integration tests use
the local `flamewarz-db` database and can modify its data.
Run `yarn format` to format the project, including Handlebars templates, with Prettier.

## Technologies Used
- Node.js
- TypeScript
- BCrypt.js
- Express.js
- Express Handlebars
- Server Architecture:
	- MongoDB
	- Mongoose
	- Robo 3T
- Testing:
	- Chai
	- Mocha
