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

const csrfToken = (html: string) => {
	const token = html.match(/name='_csrf' value='([a-f0-9]{64})'/)?.[1]
	if (!token) throw new Error('CSRF token missing from form')
	return token
}

describe('site', () => {
	it('serves the home page and static assets', async () => {
		for (const path of ['/', '/styles.css', '/assets/f-logo.svg', '/assets/arrowdownred.png',
			'/vendor/bootstrap/css/bootstrap.min.css', '/vendor/bootstrap/js/bootstrap.bundle.min.js']) {
			const response = await request.execute(server).get(path)
			chai.expect(response, path).to.have.status(200)
		}
	})

	it('accepts a valid session and rejects rotated, expired, and malformed tokens', async () => {
		const payload = {_id: '507f1f77bcf86cd799439011'}
		const valid = jwt.sign(payload, jwtSecret)
		const invalid = [
			jwt.sign(payload, randomBytes(32).toString('hex')),
			jwt.sign(payload, jwtSecret, {expiresIn: -1}), 'not-a-token',
		]
		const accepted = await request.execute(server).get('/bonfires/new').set('Cookie', `nToken=${valid}`)
		chai.expect(accepted).to.have.status(200)
		for (const token of invalid) {
			const response = await request.execute(server).get('/bonfires/new').set('Cookie', `nToken=${token}`)
			chai.expect(response).to.have.status(401)
			chai.expect(response.headers['set-cookie'][0]).to.include('nToken=;')
		}
	})

	it('rejects unauthenticated creation requests before saving', async () => {
		const bonfireSave = mock.method(Bonfire.prototype, 'save', async function (this: InstanceType<typeof Bonfire>) { return this })
		const saves = [Flame, Ember].map((model) => (
			mock.method(model.prototype, 'save', async () => { throw new Error('Unexpected save') })
		))
		const id = '507f1f77bcf86cd799439011'
		const forged = jwt.sign({_id: id}, randomBytes(32).toString('hex'))
		const page = await request.execute(server).get('/sign-in')
		const cookie = page.headers['set-cookie'][0].split(';')[0]
		const paths = ['/bonfires/new', '/flames/new', `/flames/${id}/embers`,
			`/flames/${id}/embers/${id}/replies`]
		for (const path of paths) {
			for (const cookies of [cookie, `${cookie}; nToken=${forged}`]) {
				const response = await request.execute(server).post(path)
					.set('Cookie', cookies).send({_csrf: csrfToken(page.text)})
				chai.expect(response, path).to.have.status(401)
			}
		}
		chai.expect(bonfireSave.mock.callCount()).to.equal(0)
		for (const save of saves) chai.expect(save.mock.callCount()).to.equal(0)
		const valid = jwt.sign({_id: id}, jwtSecret)
		const cookies = `${cookie}; nToken=${valid}`
		const form = await request.execute(server).get('/bonfires/new').set('Cookie', cookies)
		const created = await request.execute(server).post('/bonfires/new').set('Cookie', cookies)
			.send({title: 'Test', description: 'Test', _csrf: csrfToken(form.text)}).redirects(0)
		chai.expect(created).to.have.status(302)
		chai.expect(created.headers.location).to.equal('/bonfires')
		chai.expect(bonfireSave.mock.callCount()).to.equal(1)
	})

	it('validates CSRF tokens against the visitor and authentication session', async () => {
		const id = '507f1f77bcf86cd799439011'
		const session = jwt.sign({_id: id}, jwtSecret)
		const page = await request.execute(server).get('/sign-in')
		const cookie = page.headers['set-cookie'][0].split(';')[0]
		const cookies = `${cookie}; nToken=${session}`
		const home = await request.execute(server).get('/').set('Cookie', cookies)
		const token = csrfToken(home.text)
		const other = await request.execute(server).get('/sign-in')
		const otherCookie = other.headers['set-cookie'][0].split(';')[0]
		for (const [sentCookie, submitted] of [
			[cookies, undefined], [cookies, 'invalid'], [cookies, '0'.repeat(64)],
			[cookies, csrfToken(page.text)], ['', token], [`${otherCookie}; nToken=${session}`, token],
		] as const) {
			const response = await request.execute(server).post('/sign-out')
				.set('Cookie', sentCookie).send({_csrf: submitted})
			chai.expect(response).to.have.status(403)
		}
		const response = await request.execute(server).post('/sign-out').set('Cookie', cookies)
			.type('form').send({_csrf: token}).redirects(0)
		chai.expect(response).to.have.status(302)
		chai.expect(response.headers['set-cookie'][0]).to.include('nToken=;')
	})

	it('rejects missing and short secrets before startup', () => {
		for (const secret of [undefined, '', 'short']) {
			const env: NodeJS.ProcessEnv = {...process.env,
				DOTENV_CONFIG_PATH: join(tmpdir(), `missing-env-${randomBytes(16).toString('hex')}`)}
			if (secret === undefined) delete env.SECRET
			else env.SECRET = secret
			const result = spawnSync(process.execPath, [
				'--input-type=module', '-e',
				`import ${JSON.stringify(new URL('../server.mjs', import.meta.url).href)}`,
			], {encoding: 'utf8', env})
			chai.expect(result.status).not.to.equal(0)
			chai.expect(result.stderr).to.include('SECRET must be set')
		}
	})
})
