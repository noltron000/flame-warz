import type {JwtPayload} from 'jsonwebtoken'

export interface AuthenticatedPyro extends JwtPayload {
	_id: string
	pyroname?: string
}
