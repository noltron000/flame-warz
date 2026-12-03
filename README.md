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
out existing users; update it in every running environment and restart the app.
The build type-checks both the server and tests. Run `yarn test` to compile and execute
the integration tests. The integration tests use
the local `flamewarz-db` database and can modify its data.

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

## To Do:
### Basic `CRUD`
- [X] Start Templating
	- [X] Add & connect Handlebars
	- [X] Add Navbar
		- [X] Add a logo that links to home
		- [X] Add an h1 that links to home
		- [X] Add a CTA button that links to new-flame
	- (**stretch**) Recolor the theme to match FlameWarz' style
- [X] Complete `CRUD` of Bonfires
	- [X] `index` *View* a list of all bonfires
		- [X] Navigate to view all the Flames of the same Bonfire
	- [X] `new` *View* Bonfire creation page
	- [X] `create` *Actionably* create a Bonfire
		- [X] Add a bonfire attribute to our Flame resource
		- (**stretch**) Make its ID a hyphen-deliminated string based on its title
	- [X] `show` *View* a single Bonfire in detail
	- (**stretch**) `edit` *View* Bonfire update-content page
	- (**stretch**) `update` *Actionably* update a Bonfire
	- (**stretch**) `destroy` *Actionably* delete a Bonfire
- [X] Complete `CRUD` of Flames
	- [X] `index` *View* a list of all Flames (on current `show` Bonfire)
		- [X] Make the index route @ `/flames` go to the `flames-index` route
		- [X] Render a flames/index template @ `/flames`
		- [X] Loop over the flames object
		- [X] See what Bonfire each Flame is on
	- [X] `new` *View* Flame creation page
		- [X] Make a flames#new route (/flames/new) and template (src/views/flames/new.hbs)
		- [X] Add form to flames/new template
		- [X] See each existing Bonfire, and choose one
		- (**stretch**) Able to search for a Bonfire
		- (**stretch**) If you create a Flame from a Bonfire, it is automatically entered
	- [X] `create` *Actionably* create a Flame
		- [X] Make create Flames route and check that form data is sending to new route
		- [X] Add Flame model with mongoose
		- [X] Confirm Flames are saving to database
		- (**stretch**) Error Handling for missing fields
	- [X] `show` *View* a single Flame in detail
		- [X] Make route to `flames#show` route `/flames/:id`
		- [X] display the Flame object
		- [X] See & Link the Bonfire
	- (**stretch**) `edit` *View* Flame update-content page
	- (**stretch**) `update` *Actionably* update a Flame
	- (**stretch**) `destroy` *Actionably* delete a Flame
- [X] Complete `CRUD` of Embers
	- [X] `index` *View* a list of all embers (on current `show` Flame)
	- [X] `new` *View* ember creation box (on current `show` Flame)
	- [X] `create` *Actionably* create a ember (on current `show` Flame)
	- (**stretch**) `show` *View* a single ember in detail
		- (**stretch**) Can you show one comment in detail?
	- (**stretch**) `edit` *View* ember update-content box (on current `show` Flame)
	- (**stretch**) `update` *Actionably* update a ember (on current `show` Flame)
	- (**stretch**) `destroy` *Actionably* delete a ember (on current `show` Flame)
- [X] Sign Up & Log In (`CRUD` of Pyros)
	- (**stretch**) `index` *View* a list of all pyromancers
	- [X] `new` *View* pyromancer creation page (*sign up*)
	- [X] `create` *Actionably* create a pyromancer (*sign up*)
		- [X] use bcrypt.js to encrypt passwords
	- (**stretch**) `show` *View* a single pyromancer in detail
		- Can you make an author's username a link that displays that users's profile at `/users/:username`?
		- Can you make a `/profile` route that loads the current user and displays their posts and comments?
	- (**stretch**) `edit` *View* pyromancer update-content page
	- (**stretch**) `update` *Actionably* update a pyromancer
	- (**stretch**) `destroy` *Actionably* delete a pyromancer
	- [X] `sign in`
		- (**stretch**) Require a password confirmation field.
		- (**stretch**) Plan out how you would do a 'forget password' process.
	- [X] `sign out`
		- (**stretch**) Add a Remember Me checkbox
			- What is the difference from when it is checked or not?

### Controllers Etc.
- [X] Testing
	- [X] Test suite for `auth.test.mts` & pyros
	- (**stretch**) Test suite for `bonfires.mts`
	- (**stretch**) Test suite for `flames.test.mts`
		- (**stretch**) Test flames#create
		- (**stretch**) Test inability to create flames if not logged in
	- (**stretch**) Test suite for `embers.test.mts`
- [X] Connect embers, Flames, and Bonfires
	- [X] Each Bonfire has one parent document
	- [X] Each Bonfire has many Flames
	- [X] Each Flame has one Bonfire
	- [X] Each Flame has many embers
	- [X] Each ember has one Flame
	- (**stretch**) Each ember has many embers.
- [X] Associate Flames, embers, and votes with their author
	- [X] Each author has many embers
	- [X] Each ember has one author
	- [X] Each author has many Flames
	- [X] Each Flame has one author
- [ ] `update` Vote a Flame up or down
- [ ] `update` Vote a ember up or down
- (**stretch**) Search Functionality
