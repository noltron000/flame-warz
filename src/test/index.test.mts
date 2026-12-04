import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import jwt from 'jsonwebtoken'
import {randomBytes} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {mock} from 'node:test'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import server from '../server.mts'
import {Ember} from '../models/ember.mts'
import {Bonfire} from '../models/bonfire.mts'
import {Flame} from '../models/flame.mts'
import {jwtSecret} from '../utils/env.mts'

chai.use(chaiHttp)

describe('site', () => {
	it('Should have home page', async () => {
		const response = await request.execute(server).get('/')
		chai.expect(response).to.have.status(200)
	})

	it('serves static assets', async () => {
		for (const asset of [
			'/styles.css',
			'/assets/f-logo.svg',
			'/assets/arrowdownred.png',
			'/vendor/bootstrap/css/bootstrap.min.css',
			'/vendor/bootstrap/js/bootstrap.bundle.min.js',
		]) {
			const response = await request.execute(server).get(asset)
			chai.expect(response).to.have.status(200)
		}
	})

	it('accepts a valid session and rejects rotated, expired, and malformed tokens', async () => {
		const payload = {_id: '507f1f77bcf86cd799439011'}
		const valid = jwt.sign(payload, jwtSecret)
		const invalid = [
			jwt.sign(payload, randomBytes(32).toString('hex')),
			jwt.sign(payload, jwtSecret, {expiresIn: -1}),
			'not-a-token',
		]

		const accepted = await request
			.execute(server)
			.get('/bonfires/new')
			.set('Cookie', `nToken=${valid}`)
		chai.expect(accepted).to.have.status(200)
		for (const token of invalid) {
			const response = await request
				.execute(server)
				.get('/bonfires/new')
				.set('Cookie', `nToken=${token}`)
			chai.expect(response).to.have.status(401)
			chai.expect(response.headers['set-cookie'][0]).to.include('nToken=;')
		}
	})

	it('rejects unauthenticated creation requests before saving', async () => {
		let title: string | undefined
		const bonfireSave = mock.method(
			Bonfire.prototype,
			'save',
			async function (this: InstanceType<typeof Bonfire>) {
				title = this.title
				return this
			},
		)
		const flameSave = mock.method(Flame.prototype, 'save', async () => {
			throw new Error('Unexpected flame save')
		})
		const emberSave = mock.method(Ember.prototype, 'save', async () => {
			throw new Error('Unexpected ember save')
		})
		const id = '507f1f77bcf86cd799439011'
		const forged = jwt.sign({_id: id}, randomBytes(32).toString('hex'))
		const paths = [
			'/bonfires/new',
			'/flames/new',
			`/flames/${id}/embers`,
			`/flames/${id}/embers/${id}/replies`,
		]

		for (const path of paths) {
			const anonymous = await request.execute(server).post(path).send({})
			chai.expect(anonymous).to.have.status(401)
			const invalid = await request
				.execute(server)
				.post(path)
				.set('Cookie', `nToken=${forged}`)
				.send({})
			chai.expect(invalid).to.have.status(401)
		}
		chai.expect(bonfireSave.mock.callCount()).to.equal(0)
		chai.expect(flameSave.mock.callCount()).to.equal(0)
		chai.expect(emberSave.mock.callCount()).to.equal(0)

		const valid = jwt.sign({_id: id}, jwtSecret)
		const authenticated = await request
			.execute(server)
			.post('/bonfires/new')
			.set('Cookie', `nToken=${valid}`)
			.send({title: 'Test', description: 'Test'})
			.redirects(0)
		chai.expect(authenticated).to.have.status(302)
		chai.expect(authenticated.headers.location).to.equal('/bonfires')
		chai.expect(bonfireSave.mock.callCount()).to.equal(1)
		chai.expect(title).to.equal('Test')
	})

	it('rejects missing and short secrets before startup', () => {
		for (const secret of [undefined, '', 'short']) {
			const env: NodeJS.ProcessEnv = {
				...process.env,
				DOTENV_CONFIG_PATH: join(
					tmpdir(),
					`missing-env-${randomBytes(16).toString('hex')}`,
				),
			}
			if (secret === undefined) delete env.SECRET
			else env.SECRET = secret
			const result = spawnSync(
				process.execPath,
				[
					'--input-type=module',
					'-e',
					`import ${JSON.stringify(new URL('../server.mjs', import.meta.url).href)}`,
				],
				{encoding: 'utf8', env},
			)
			chai.expect(result.status).not.to.equal(0)
			chai.expect(result.stderr).to.include('SECRET must be set')
		}
	})
})
