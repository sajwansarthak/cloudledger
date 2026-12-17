/**
 * Validate and normalise parts of the request with Zod schemas, e.g.
 *   validate({ params: idParams, body: createProjectSchema })
 *
 * Parsed values go to `req.valid` rather than overwriting `req.body`/`req.query`
 * (in Express 5 `req.query` is a read-only getter). A failed parse throws a
 * ZodError, which the central error handler turns into a 400 with field details.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    req.valid = {};
    for (const part of ['params', 'query', 'body']) {
      if (schemas[part]) {
        req.valid[part] = schemas[part].parse(req[part] ?? {});
      }
    }
    next();
  };
}
