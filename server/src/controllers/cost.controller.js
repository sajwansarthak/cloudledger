import * as costs from '../services/cost.service.js';

export async function upsertForProject(req, res) {
  res.json(await costs.upsertMonthCosts(req.user.id, req.valid.params.id, req.valid.body));
}

export async function remove(req, res) {
  await costs.deleteCostEntry(req.user.id, req.valid.params.id);
  res.status(204).end();
}
