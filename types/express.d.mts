import type {AuthenticatedPyro} from './auth.mts'

declare global {
	namespace Express {
		interface Request {
			pyro: AuthenticatedPyro | null
		}

		interface Locals {
			authPyro: AuthenticatedPyro | null
		}
	}
}

export {}
