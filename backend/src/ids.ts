import { z } from 'zod'

const LARGEST_POSTGRES_INTEGER = 2_147_483_647

export const rowId = z.coerce.number().int().positive().max(LARGEST_POSTGRES_INTEGER)
