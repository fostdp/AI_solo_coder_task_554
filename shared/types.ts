export interface IceParams {
  temperature: number;
  waterContent: number;
  time: number;
}

export interface IcePoint {
  x: number;
  y: number;
}

export interface AeroPerformance {
  iceType: 'rime' | 'glaze';
  iceThickness: number;
  liftCoefficient: number;
  dragCoefficient: number;
  liftDragRatio: number;
}

export interface IceSheddingEvent {
  eventType: 'shedding' | 'melting' | 'sublimation';
  timestamp: number;
  iceMassLost: number;
  thicknessReduction: number;
  aeroImpact: {
    liftRecovery: number;
    dragReduction: number;
  };
}

export interface IceSnapshot {
  id?: number;
  name: string;
  createdAt: string;
  params: IceParams;
  performance: AeroPerformance;
  iceShape: IcePoint[];
  isSheddingEvent?: boolean;
  eventType?: string;
  iceMassLost?: number;
  thicknessReduction?: number;
  liftRecovery?: number;
  dragReduction?: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
