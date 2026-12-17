import { Router } from 'express';
import * as costs from '../controllers/cost.controller.js';
import * as dashboard from '../controllers/dashboard.controller.js';
import { isDBConnected } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams, monthQuery } from '../validators/common.js';
import authRoutes from './auth.routes.js';
import projectRoutes from './project.routes.js';
import resourceRoutes from './resource.routes.js';

const router = Router();

// Used by Docker and uptime checks: 503 tells the orchestrator the DB is unreachable.
router.get('/health', (_req, res) => {
  const db = isDBConnected() ? 'up' : 'down';
  res.status(db === 'up' ? 200 : 503).json({ status: db === 'up' ? 'ok' : 'degraded', db });
});

router.use('/auth', authRoutes);
router.use('/projects', projectRoutes);
router.use('/resources', resourceRoutes);
router.delete('/costs/:id', requireAuth, validate({ params: idParams }), costs.remove);
router.get('/dashboard', requireAuth, validate({ query: monthQuery }), dashboard.show);

export default router;
