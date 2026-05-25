import { getDatabase, saveDatabase } from '../db/index.js';
import { IceSnapshot } from '../../shared/types.js';

export interface SnapshotRow {
  id: number;
  name: string;
  created_at: string;
  temperature: number;
  water_content: number;
  sim_time: number;
  ice_type: string;
  ice_thickness: number;
  lift_coeff: number;
  drag_coeff: number;
  lift_drag_ratio: number;
  ice_shape: string;
  is_shedding_event: number;
  event_type: string;
  ice_mass_lost: number;
  thickness_reduction: number;
  lift_recovery: number;
  drag_reduction: number;
}

export interface SheddingEventData {
  eventType: 'shedding' | 'melting' | 'sublimation';
  iceMassLost: number;
  thicknessReduction: number;
  liftRecovery: number;
  dragReduction: number;
}

function rowToSnapshot(row: SnapshotRow): IceSnapshot {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    params: {
      temperature: row.temperature,
      waterContent: row.water_content,
      time: row.sim_time,
    },
    performance: {
      iceType: row.ice_type as 'rime' | 'glaze',
      iceThickness: row.ice_thickness,
      liftCoefficient: row.lift_coeff,
      dragCoefficient: row.drag_coeff,
      liftDragRatio: row.lift_drag_ratio,
    },
    iceShape: JSON.parse(row.ice_shape),
    isSheddingEvent: row.is_shedding_event === 1,
    eventType: row.event_type,
    iceMassLost: row.ice_mass_lost,
    thicknessReduction: row.thickness_reduction,
    liftRecovery: row.lift_recovery,
    dragReduction: row.drag_reduction,
  };
}

export function getAllSnapshots(): IceSnapshot[] {
  const db = getDatabase();
  if (!db) return [];

  const stmt = db.prepare(`
    SELECT * FROM ice_snapshots ORDER BY created_at DESC
  `);
  const rows = stmt.getAsObject() as unknown as SnapshotRow[];
  
  return Array.isArray(rows) ? rows.map(rowToSnapshot) : [];
}

export function getSnapshotById(id: number): IceSnapshot | null {
  const db = getDatabase();
  if (!db) return null;

  const stmt = db.prepare(`
    SELECT * FROM ice_snapshots WHERE id = ?
  `);
  stmt.bind([id]);
  const result = stmt.getAsObject() as unknown as SnapshotRow;
  
  return result ? rowToSnapshot(result) : null;
}

export function getSheddingEventSnapshots(): IceSnapshot[] {
  const db = getDatabase();
  if (!db) return [];

  const stmt = db.prepare(`
    SELECT * FROM ice_snapshots 
    WHERE is_shedding_event = 1 
    ORDER BY created_at DESC
  `);
  const rows = stmt.getAsObject() as unknown as SnapshotRow[];
  
  return Array.isArray(rows) ? rows.map(rowToSnapshot) : [];
}

export function createSnapshot(
  snapshot: Omit<IceSnapshot, 'id' | 'createdAt'>,
  sheddingEvent?: SheddingEventData
): IceSnapshot {
  const db = getDatabase();
  if (!db) throw new Error('Database not initialized');

  const isSheddingEvent = sheddingEvent ? 1 : 0;
  
  const stmt = db.prepare(`
    INSERT INTO ice_snapshots (
      name, temperature, water_content, sim_time,
      ice_type, ice_thickness, lift_coeff, drag_coeff,
      lift_drag_ratio, ice_shape, created_at,
      is_shedding_event, event_type, ice_mass_lost,
      thickness_reduction, lift_recovery, drag_reduction
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?, ?, ?, ?, ?, ?)
  `);

  stmt.run([
    snapshot.name,
    snapshot.params.temperature,
    snapshot.params.waterContent,
    snapshot.params.time,
    snapshot.performance.iceType,
    snapshot.performance.iceThickness,
    snapshot.performance.liftCoefficient,
    snapshot.performance.dragCoefficient,
    snapshot.performance.liftDragRatio,
    JSON.stringify(snapshot.iceShape),
    isSheddingEvent,
    sheddingEvent?.eventType || null,
    sheddingEvent?.iceMassLost || 0,
    sheddingEvent?.thicknessReduction || 0,
    sheddingEvent?.liftRecovery || 0,
    sheddingEvent?.dragReduction || 0,
  ]);

  saveDatabase();

  const id = db.exec('SELECT last_insert_rowid() as id')[0].values[0][0] as number;
  const created = getSnapshotById(id);
  
  if (!created) throw new Error('Failed to create snapshot');
  return created;
}

export function createSheddingEventSnapshot(
  baseSnapshot: Omit<IceSnapshot, 'id' | 'createdAt'>,
  sheddingEvent: SheddingEventData
): IceSnapshot {
  const db = getDatabase();
  if (!db) throw new Error('Database not initialized');

  const stmt = db.prepare(`
    INSERT INTO ice_snapshots (
      name, temperature, water_content, sim_time,
      ice_type, ice_thickness, lift_coeff, drag_coeff,
      lift_drag_ratio, ice_shape, created_at,
      is_shedding_event, event_type, ice_mass_lost,
      thickness_reduction, lift_recovery, drag_reduction
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), 1, ?, ?, ?, ?, ?)
  `);

  stmt.run([
    baseSnapshot.name,
    baseSnapshot.params.temperature,
    baseSnapshot.params.waterContent,
    baseSnapshot.params.time,
    baseSnapshot.performance.iceType,
    baseSnapshot.performance.iceThickness,
    baseSnapshot.performance.liftCoefficient,
    baseSnapshot.performance.dragCoefficient,
    baseSnapshot.performance.liftDragRatio,
    JSON.stringify(baseSnapshot.iceShape),
    sheddingEvent.eventType,
    sheddingEvent.iceMassLost,
    sheddingEvent.thicknessReduction,
    sheddingEvent.liftRecovery,
    sheddingEvent.dragReduction,
  ]);

  const snapshotId = db.exec('SELECT last_insert_rowid() as id')[0].values[0][0] as number;

  const eventStmt = db.prepare(`
    INSERT INTO ice_shedding_events (
      snapshot_id, event_type, ice_mass_lost, thickness_reduction,
      lift_recovery, drag_reduction, temperature, water_content
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  eventStmt.run([
    snapshotId,
    sheddingEvent.eventType,
    sheddingEvent.iceMassLost,
    sheddingEvent.thicknessReduction,
    sheddingEvent.liftRecovery,
    sheddingEvent.dragReduction,
    baseSnapshot.params.temperature,
    baseSnapshot.params.waterContent,
  ]);

  saveDatabase();

  const created = getSnapshotById(snapshotId);
  if (!created) throw new Error('Failed to create shedding event snapshot');
  return created;
}

export function deleteSnapshot(id: number): boolean {
  const db = getDatabase();
  if (!db) return false;

  const stmt = db.prepare('DELETE FROM ice_snapshots WHERE id = ?');
  stmt.run([id]);
  saveDatabase();

  return true;
}

export function getSheddingStats(): {
  totalEvents: number;
  eventByType: { [key: string]: number };
  avgLiftRecovery: number;
  avgDragReduction: number;
} {
  const db = getDatabase();
  if (!db) {
    return { totalEvents: 0, eventByType: {}, avgLiftRecovery: 0, avgDragReduction: 0 };
  }

  const result = db.exec(`
    SELECT 
      COUNT(*) as total,
      event_type,
      AVG(lift_recovery) as avg_lift,
      AVG(drag_reduction) as avg_drag
    FROM ice_shedding_events
    GROUP BY event_type
  `);

  if (!result || result.length === 0) {
    return { totalEvents: 0, eventByType: {}, avgLiftRecovery: 0, avgDragReduction: 0 };
  }

  const total = db.exec('SELECT COUNT(*) as total FROM ice_shedding_events')[0].values[0][0] as number;
  
  const eventByType: { [key: string]: number } = {};
  let totalLift = 0;
  let totalDrag = 0;
  let typeCount = 0;

  result[0].values.forEach((row: any) => {
    eventByType[row[1]] = row[0];
    totalLift += row[2];
    totalDrag += row[3];
    typeCount++;
  });

  return {
    totalEvents: total,
    eventByType,
    avgLiftRecovery: typeCount > 0 ? totalLift / typeCount : 0,
    avgDragReduction: typeCount > 0 ? totalDrag / typeCount : 0,
  };
}
