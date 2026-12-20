import { applyDecorators, type PipeTransform } from '@nestjs/common';
import { ApiQuery } from '@nestjs/swagger';
import { z } from 'zod';

import { ValidationError } from './errors.ts';

/** Validates with the shared contract instead of a second definition in DTO classes. */
export class ZodPipe<T> implements PipeTransform<unknown, T> {
  public constructor(private readonly schema: z.ZodType<T>) {}

  public transform(value: unknown): T {
    const parsed = this.schema.safeParse(value);
    if (parsed.success) return parsed.data;
    throw new ValidationError(
      parsed.error.issues.map(i => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    );
  }
}

/** The same contract, as the OpenAPI schema of the endpoint. */
export const openApi = (schema: z.ZodType): Record<string, unknown> => {
  const { $schema: _, ...rest } = z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    io: 'input',
    // Coerced query parameters accept any input: documented as their output type.
    override: ({ zodSchema, jsonSchema }) => {
      if (zodSchema._zod.def.type === 'number') jsonSchema.type ??= 'number';
    },
  });
  return rest;
};

/** Documents each property of a query contract as a parameter. */
export const ApiZodQuery = (schema: z.ZodType) => {
  const { properties = {}, required = [] } = openApi(schema) as {
    properties?: Record<string, Record<string, unknown>>;
    required?: string[];
  };
  return applyDecorators(
    ...Object.entries(properties).map(([name, property]) =>
      ApiQuery({ name, required: required.includes(name), schema: property }),
    ),
  );
};
