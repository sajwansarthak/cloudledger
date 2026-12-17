import * as projects from '../services/project.service.js';
import { currentMonth } from '../utils/month.js';

export async function list(req, res) {
  const month = req.valid.query.month ?? currentMonth();
  res.json({ month, projects: await projects.listProjects(req.user.id, month) });
}

export async function get(req, res) {
  const month = req.valid.query.month ?? currentMonth();
  res.json({ project: await projects.getProjectSummary(req.user.id, req.valid.params.id, month) });
}

export async function create(req, res) {
  const project = await projects.createProject(req.user.id, req.valid.body);
  res.status(201).json({ project });
}

export async function update(req, res) {
  const project = await projects.updateProject(req.user.id, req.valid.params.id, req.valid.body);
  res.json({ project });
}

export async function remove(req, res) {
  await projects.deleteProject(req.user.id, req.valid.params.id);
  res.status(204).end();
}
