import express from 'express';
import {
  getAll,
  getById,
  create,
  remove,
  getSheddingSnapshots,
  createSheddingSnapshot,
  getStats,
} from '../controllers/snapshotController.js';

const router = express.Router();

router.get('/', getAll);
router.get('/stats', getStats);
router.get('/shedding', getSheddingSnapshots);
router.get('/:id', getById);
router.post('/', create);
router.post('/shedding', createSheddingSnapshot);
router.delete('/:id', remove);

export default router;
