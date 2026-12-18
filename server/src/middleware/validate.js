// Parses body, query and params with Zod and stores the results on req.valid (spec §4).
// Express 5's req.query is read-only, so parsed values never replace the originals.
// A ZodError is thrown to the error handler, which answers 400 VALIDATION_ERROR.
export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    req.valid = {
      body: body ? body.parse(req.body ?? {}) : undefined,
      query: query ? query.parse(req.query ?? {}) : undefined,
      params: params ? params.parse(req.params ?? {}) : undefined,
    };
    next();
  };
}
