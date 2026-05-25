import { Request, Response } from 'express';
import {
  getAllSnapshots,
  getSnapshotById,
  createSnapshot,
  deleteSnapshot,
  getSheddingEventSnapshots,
  createSheddingEventSnapshot,
  getSheddingStats,
} from '../services/snapshotService.js';
import { ApiResponse, IceSnapshot, IceSheddingEvent } from '../../shared/types.js';

export async function getAll(req: Request, res: Response<ApiResponse<IceSnapshot[]>>) {
  try {
    const snapshots = getAllSnapshots();
    res.json({ success: true, data: snapshots });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch snapshots' });
  }
}

export async function getById(req: Request<{ id: string }>, res: Response<ApiResponse<IceSnapshot>>) {
  try {
    const id = parseInt(req.params.id);
    const snapshot = getSnapshotById(id);
    
    if (!snapshot) {
      return res.status(404).json({ success: false, error: 'Snapshot not found' });
    }
    
    res.json({ success: true, data: snapshot });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch snapshot' });
  }
}

export async function create(req: Request<{}, {}, Omit<IceSnapshot, 'id' | 'createdAt'>>, res: Response<ApiResponse<IceSnapshot>>) {
  try {
    const snapshot = createSnapshot(req.body);
    res.status(201).json({ success: true, data: snapshot });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to create snapshot' });
  }
}

export async function remove(req: Request<{ id: string }>, res: Response<ApiResponse<null>>) {
  try {
    const id = parseInt(req.params.id);
    const deleted = deleteSnapshot(id);
    
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Snapshot not found' });
    }
    
    res.json({ success: true, data: null });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to delete snapshot' });
  }
}

export async function getSheddingSnapshots(req: Request, res: Response<ApiResponse<IceSnapshot[]>>) {
  try {
    const snapshots = getSheddingEventSnapshots();
    res.json({ success: true, data: snapshots });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch shedding snapshots' });
  }
}

interface CreateSheddingSnapshotRequest {
  snapshot: Omit<IceSnapshot, 'id' | 'createdAt'>;
  sheddingEvent: {
    eventType: 'shedding' | 'melting' | 'sublimation';
    iceMassLost: number;
    thicknessReduction: number;
    liftRecovery: number;
    dragReduction: number;
  };
}

export async function createSheddingSnapshot(
  req: Request<{}, {}, CreateSheddingSnapshotRequest>, 
  res: Response<ApiResponse<IceSnapshot>>
) {
  try {
    const { snapshot, sheddingEvent } = req.body;
    
    if (!snapshot || !sheddingEvent) {
      return res.status(400).json({ 
        success: false, 
        error: 'Snapshot data and shedding event data are required' 
      });
    }

    const createdSnapshot = createSheddingEventSnapshot(snapshot, sheddingEvent);
    res.status(201).json({ success: true, data: createdSnapshot });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to create shedding event snapshot' });
  }
}

export async function getStats(req: Request, res: Response<ApiResponse<any>>) {
  try {
    const stats = getSheddingStats();
    res.json({ success: true, data: stats });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch statistics' });
  }
}
