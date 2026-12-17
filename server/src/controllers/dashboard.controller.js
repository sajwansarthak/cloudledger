import { getDashboard } from '../services/dashboard.service.js';
import { currentMonth } from '../utils/month.js';

export async function show(req, res) {
  const month = req.valid.query.month ?? currentMonth();
  res.json(await getDashboard(req.user.id, month));
}
