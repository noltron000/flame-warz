[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE.md)

# Flame Warz
*This project is live on the web at **[projects.nebuloid.dev/flame-warz](https://projects.nebuloid.dev/flame-warz/)**.*

*Flame Warz* is a reddit clone that explores resource relationships in [*MongoDB*](https://www.mongodb.com/).
It combines resource concepts through Pyros, Bonfires, Flames, and Embers.
These are quirky names for Users, Subreddits, and Posts.
Pyros can create accounts, publish Flames inside Bonfires, reply with Embers, and jeer both Flames and Embers.
Bonfires and Flames can be edited by their owners.

Oh.
One more thing?
You can't upvote, *you can only downvote*.

> #### Author's Note
> Thanks for visiting my project repository!
> This project was built during my studies at [Make School], as a part of its Backend 1.2 course.
> It uses MongoDB relationships to connect users, posts, discussions, and nested replies.
> I have revisited the project since then to complete and improve its implementation.

## Technologies Used
- MongoDB Atlas
- Robo 3T
- Render
- Cloudflare Workers
- Mongoose
- Node.js
- TypeScript
- Express.js
- Handlebars.js
- Bootstrap
- BCrypt.js
- JSON Web Tokens
- Chai
- Mocha

## Features
- Pyro registration, sign-in, sign-out, profile editing, and account deletion
- Bonfire creation and editing
- Flame creation and editing
- Ember creation and nested replies
- Jeers for both Flames and Embers
- Owner-only account and resource editing controls
- CSRF protection for form submissions
- JWT authentication through an HTTP-only cookie
- MongoDB-backed timestamps and resource relationships
- Responsive Handlebars templates with Bootstrap

## Site Structure
- Homepage
- Pyros
	- Pyro Index
	- Public Pyro Profile
	- Owner Pyro Editor
- Bonfires
	- Bonfire Index
	- Create Bonfire
	- Bonfire Detail
	- Owner Bonfire Editor
- Flames
	- Universal Flame Index
	- Create Flame
	- Flame Detail
	- Nested Ember Replies
	- Owner Flame Editor
- Jeers
	- Jeer Flame
	- Jeer Ember

The project roadmap and route checklist are available in [INSTRUCTIONS.md](INSTRUCTIONS.md).


## Local Setup
To run this app, follow these steps:

### First Time Local Setup
1. open a terminal session
1. ensure you have [node.js] and [yarn] installed
1. ensure MongoDB is installed and running locally
1. clone this repository into a desirable directory
1. within a terminal, `cd` into the app's directory
1. run `yarn install --frozen-lockfile`
1. copy `.env.example` to `.env`
1. set `SECRET` to a unique random value of at least 32 bytes
1. keep `MONGODB_URI=mongodb://localhost/flame-warz` or replace it with your own MongoDB connection

You can generate a secret locally with:
```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Never commit or share `SECRET`.

### Running the App Locally
1. open a terminal session
1. ensure MongoDB is listening at `127.0.0.1:27017`
1. open a second terminal session
1. `cd` into the app's directory
1. run `yarn start`
1. navigate to [http://localhost:3000](http://localhost:3000/) in a web browser

The start script builds the TypeScript source before launching the server.

To build and run the integration tests, run:

```sh
yarn test
```

The integration tests use the local `flame-warz` database and may modify its data.
Format the project source and Handlebars templates with:

```sh
yarn format
```

## Production Architecture
The production setup runs this Express app on **Render**, stores data in **MongoDB Atlas**, and uses a **Cloudflare Worker** to route `https://projects.nebuloid.dev/flame-warz` to Render.

The deployment configuration in [render.yaml](render.yaml) sets `PUBLIC_BASE_PATH=/flame-warz`.
Render generates `SECRET`, while `MONGODB_URI` must be supplied as an environment variable.

[Make School]: https://www.makeschool.com/
[node.js]: https://nodejs.org/en/
[yarn]: https://yarnpkg.com/
