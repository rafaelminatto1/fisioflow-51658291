import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import Ajv, { type ValidateFunction } from 'ajv'
import addFormats from 'ajv-formats'
import { load } from 'js-yaml'

const OPENAPI_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'openapi',
  'openapi.yaml',
)

export interface OpenApiDocument {
  readonly openapi: string
  readonly paths: Record<string, Record<string, unknown>>
  readonly components: { readonly schemas: Record<string, unknown> }
}

let cached: OpenApiDocument | undefined

/** O contrato é a fonte da verdade; nenhum DTO é escrito à mão a partir dele. */
export function loadOpenApiDocument(): OpenApiDocument {
  cached ??= load(readFileSync(OPENAPI_PATH, 'utf8')) as OpenApiDocument
  return cached
}

const ajv = new Ajv({ strict: false, allErrors: true })
addFormats(ajv)

const validators = new Map<string, ValidateFunction>()

/**
 * Valida um payload contra um schema nomeado do contrato. É o que os contract
 * tests usam para provar que a API não derivou do OpenAPI — inclusive
 * `additionalProperties: false`, que pega campo vazado sem querer.
 */
export function validateAgainstSchema(
  schemaName: string,
  payload: unknown,
): { valid: true } | { valid: false; errors: string[] } {
  const document = loadOpenApiDocument()

  let validate = validators.get(schemaName)
  if (validate === undefined) {
    if (document.components.schemas[schemaName] === undefined) {
      throw new Error(`schema desconhecido no contrato: ${schemaName}`)
    }
    // Compila o documento inteiro como raiz e aponta para o schema desejado,
    // para que os `$ref: '#/components/schemas/...'` internos resolvam.
    validate = ajv.compile({
      $ref: `#/components/schemas/${schemaName}`,
      components: document.components,
    })
    validators.set(schemaName, validate)
  }

  if (validate(payload)) {
    return { valid: true }
  }

  return {
    valid: false,
    errors: (validate.errors ?? []).map(
      (error) => `${error.instancePath || '/'} ${error.message ?? 'inválido'}`,
    ),
  }
}
