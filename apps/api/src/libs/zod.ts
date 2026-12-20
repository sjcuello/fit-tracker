import type { PipeTransform } from '@nestjs/common';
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
  });
  return rest;
};
