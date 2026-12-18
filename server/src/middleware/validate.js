// Parses body, query and params with Zod and stores the results on req.valid (spec §4).
// Express 5's req.query is read-only, so parsed values never replace the originals.
// A ZodError is thrown to the error handler, which answers 400 VALIDATION_ERROR; bad route
// params (ids) answer 400 INVALID_ID.
import { AppError } from '../utils/AppError.js';

export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    let parsedParams;
    if (params) {
      const result = params.safeParse(req.params ?? {});
      if (!result.success) throw new AppError(400, 'INVALID_ID', 'That id is not valid.');
      parsedParams = result.data;
    }
    req.valid = {
      body: body ? body.parse(req.body ?? {}) : undefined,
      query: query ? query.parse(req.query ?? {}) : undefined,
      params: parsedParams,
    };
    next();
  };
}
