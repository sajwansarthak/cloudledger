/**
 * Shared JSON shape for every model: expose `id` instead of `_id`, drop `__v`,
 * and let each model rename or hide its own fields (e.g. cents -> dollars).
 */
export function applyToJSON(schema, transform = () => {}) {
  schema.set('toJSON', {
    versionKey: false,
    transform(_doc, ret) {
      ret.id = String(ret._id);
      delete ret._id;
      transform(ret);
      return ret;
    },
  });
}
