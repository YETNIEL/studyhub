/**
 * Tiny request-validation helpers for the API routes.
 * Throw ApiError so the central error handler can answer with JSON.
 */

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

export function badRequest(message, details) {
  return new ApiError(400, message, details)
}

export function notFound(message = 'Not found') {
  return new ApiError(404, message)
}

/** Required non-empty string, trimmed and length-capped. */
export function requireString(value, field, { max = 2000, min = 1 } = {}) {
  if (typeof value !== 'string') throw badRequest(`${field} must be a string`)
  const trimmed = value.trim()
  if (trimmed.length < min) throw badRequest(`${field} is required`)
  if (trimmed.length > max) throw badRequest(`${field} must be at most ${max} characters`)
  return trimmed
}

/** Optional string: undefined/null/'' become null. */
export function optionalString(value, field, { max = 2000 } = {}) {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') throw badRequest(`${field} must be a string`)
  const trimmed = value.trim()
  if (trimmed.length === 0) return null
  if (trimmed.length > max) throw badRequest(`${field} must be at most ${max} characters`)
  return trimmed
}

/** Finite number inside a range. */
export function requireNumber(value, field, { min = -Infinity, max = Infinity, fallback } = {}) {
  if (value === undefined && fallback !== undefined) return fallback
  const number = Number(value)
  if (!Number.isFinite(number)) throw badRequest(`${field} must be a number`)
  if (number < min || number > max) throw badRequest(`${field} must be between ${min} and ${max}`)
  return number
}

/** Query-string integer with a default. */
export function queryInt(value, field, { min = 0, max = 1000, fallback } = {}) {
  if (value === undefined || value === '') return fallback
  const number = Number(value)
  if (!Number.isInteger(number) || number < min || number > max) {
    throw badRequest(`${field} must be an integer between ${min} and ${max}`)
  }
  return number
}
