import { Router } from 'express';
import * as resources from '../controllers/resource.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import { updateResourceSchema } from '../validators/resource.schemas.js';

const router = Router();
router.use(requireAuth);

router.patch('/:id', validate({ params: idParams, body: updateResourceSchema }), resources.update);
router.delete('/:id', validate({ params: idParams }), resources.remove);
router.get('/:id/costs/export', validate({ params: idParams }), resources.exportCostHistory);
router.get('/:id/costs', validate({ params: idParams }), resources.costHistory);

export default router;
