import { createHandler } from '../../server/handler.js'
import { services } from '../../server/services.js'

export const handler = createHandler(services)
