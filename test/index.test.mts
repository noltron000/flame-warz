import * as chai from 'chai'
import chaiHttp, {request} from 'chai-http'
import jwt from 'jsonwebtoken'
import {randomBytes} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import server from '../server.mts'
import {jwtSecret} from '../utilities/env.mts'

chai.use(chaiHttp)

describe('site', () => {
	it('Should have home page', async () => {
		const response = await request.execute(server).get('/')
		chai.expect(response).to.have.status(200)
	})

	it('accepts a valid session and rejects rotated, expired, and malformed tokens', async () => {
		const payload = {_id: '507f1f77bcf86cd799439011'}
		const valid = jwt.sign(payload, jwtSecret)
		const invalid = [
			jwt.sign(payload, randomBytes(32).toString('hex')),
			jwt.sign(payload, jwtSecret, {expiresIn: -1}),
			'not-a-token',
		]

		const accepted = await request.execute(server).get('/f/new').set('Cookie', `nToken=${valid}`)
		chai.expect(accepted).to.have.status(200)
		for (const token of invalid) {
			const response = await request
				.execute(server)
				.get('/f/new')
				.set('Cookie', `nToken=${token}`)
			chai.expect(response).to.have.status(401)
			chai.expect(response.headers['set-cookie'][0]).to.include('nToken=;')
		}
	})

	it('rejects missing and short secrets before startup', () => {
		for (const secret of [undefined, '', 'short']) {
			const env: NodeJS.ProcessEnv = {
				...process.env,
				DOTENV_CONFIG_PATH: join(tmpdir(), `missing-env-${randomBytes(16).toString('hex')}`),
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
