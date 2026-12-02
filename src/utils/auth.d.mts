import type {JwtPayload} from 'jsonwebtoken'

interface AuthenticatedPyro extends JwtPayload {
	_id: string
	pyroname?: string
}

export type {AuthenticatedPyro}
