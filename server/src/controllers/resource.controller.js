import * as resources from '../services/resource.service.js';
import { currentMonth } from '../utils/month.js';

export async function listForProject(req, res) {
  const month = req.valid.query.month ?? currentMonth();
  const items = await resources.listResources(req.user.id, req.valid.params.id, month);
  res.json({ month, resources: items });
}

export async function createForProject(req, res) {
  const resource = await resources.createResource(req.user.id, req.valid.params.id, req.valid.body);
  res.status(201).json({ resource });
}

export async function update(req, res) {
  const resource = await resources.updateResource(req.user.id, req.valid.params.id, req.valid.body);
  res.json({ resource });
}

export async function remove(req, res) {
  await resources.deleteResource(req.user.id, req.valid.params.id);
  res.status(204).end();
}

export async function costHistory(req, res) {
  res.json(await resources.getResourceCosts(req.user.id, req.valid.params.id));
}

export async function exportCostHistory(req, res) {
  const { resource, csv } = await resources.getResourceCostHistoryCsv(
    req.user.id,
    req.valid.params.id,
  );
  const filename =
    resource.name.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '') || 'resource';

  res
    .type('text/csv')
    .set('Content-Disposition', `attachment; filename="${filename}-cost-history.csv"`)
    .send(csv);
}
