import { Router } from 'express';
import * as costs from '../controllers/cost.controller.js';
import * as projects from '../controllers/project.controller.js';
import * as resources from '../controllers/resource.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams, monthQuery } from '../validators/common.js';
import { upsertCostsSchema } from '../validators/cost.schemas.js';
import { createProjectSchema, updateProjectSchema } from '../validators/project.schemas.js';
import { createResourceSchema } from '../validators/resource.schemas.js';

const router = Router();
router.use(requireAuth);

router.get('/', validate({ query: monthQuery }), projects.list);
router.post('/', validate({ body: createProjectSchema }), projects.create);
router.get('/:id', validate({ params: idParams, query: monthQuery }), projects.get);
router.patch('/:id', validate({ params: idParams, body: updateProjectSchema }), projects.update);
router.delete('/:id', validate({ params: idParams }), projects.remove);

// Resources and costs that belong to one project.
router.get(
  '/:id/resources',
  validate({ params: idParams, query: monthQuery }),
  resources.listForProject,
);
router.post(
  '/:id/resources',
  validate({ params: idParams, body: createResourceSchema }),
  resources.createForProject,
);
router.put(
  '/:id/costs',
  validate({ params: idParams, body: upsertCostsSchema }),
  costs.upsertForProject,
);

export default router;
