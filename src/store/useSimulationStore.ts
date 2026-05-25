import { create } from 'zustand';
import { IceParams, IcePoint, AeroPerformance, IceSnapshot } from '../../shared/types';
import {
  generateAirfoilPoints,
  determineIceType,
  performIceGrowthTimeStep,
  updateIceShape,
  calculateAeroPerformance,
  calculateAverageIceThickness,
  getLeadingEdgeThickness,
  detectIceShedding,
  type CollectionEfficiency,
  type HeatTransferResult,
  type IceGrowthStep,
  type IceSheddingEvent,
} from '../utils/iceModel';

interface SimulationState {
  isRunning: boolean;
  params: IceParams;
  airfoilPoints: IcePoint[];
  iceShapePoints: IcePoint[];
  iceThicknessArray: number[];
  previousThicknessArray: number[];
  iceThickness: number;
  performance: AeroPerformance;
  snapshots: IceSnapshot[];
  
  collectionEfficiencies: CollectionEfficiency[];
  heatTransferResults: HeatTransferResult[];
  currentFreezingFraction: number;
  
  sheddingEvents: IceSheddingEvent[];
  lastSheddingTime: number;
  isShedding: boolean;

  setIsRunning: (running: boolean) => void;
  setTemperature: (temp: number) => void;
  setWaterContent: (content: number) => void;
  updateSimulation: (deltaTime: number) => void;
  resetSimulation: () => void;
  saveSnapshot: (name: string, isSheddingEvent?: boolean, sheddingEventData?: any) => Promise<boolean>;
  loadSnapshots: () => Promise<void>;
  deleteSnapshot: (id: number) => Promise<boolean>;
  triggerSheddingSnapshot: (event: IceSheddingEvent) => Promise<boolean>;
}

const initialParams: IceParams = {
  temperature: -10,
  waterContent: 50,
  time: 0,
};

const initialAirfoil = generateAirfoilPoints(100);
const initialIceThicknessArray = new Array(initialAirfoil.length).fill(0);

const initialPerformance: AeroPerformance = {
  iceType: 'rime',
  iceThickness: 0,
  liftCoefficient: 0.85,
  dragCoefficient: 0.015,
  liftDragRatio: 56.7,
};

export const useSimulationStore = create<SimulationState>((set, get) => ({
  isRunning: false,
  params: initialParams,
  airfoilPoints: initialAirfoil,
  iceShapePoints: initialAirfoil,
  iceThicknessArray: initialIceThicknessArray,
  previousThicknessArray: initialIceThicknessArray,
  iceThickness: 0,
  performance: initialPerformance,
  snapshots: [],
  collectionEfficiencies: [],
  heatTransferResults: [],
  currentFreezingFraction: 0.5,
  sheddingEvents: [],
  lastSheddingTime: 0,
  isShedding: false,

  setIsRunning: (running: boolean) => set({ isRunning: running }),

  setTemperature: (temp: number) => {
    set((state) => ({
      params: { ...state.params, temperature: temp },
    }));
  },

  setWaterContent: (content: number) => {
    set((state) => ({
      params: { ...state.params, waterContent: content },
    }));
  },

  updateSimulation: (deltaTime: number) => {
    const state = get();
    if (!state.isRunning) return;

    const scaledDt = deltaTime * 10;
    const previousThickness = [...state.iceThicknessArray];

    const iceGrowthStep: IceGrowthStep = performIceGrowthTimeStep(
      state.airfoilPoints,
      state.iceShapePoints,
      state.params,
      state.iceThicknessArray,
      scaledDt
    );

    const avgFreezingFraction = iceGrowthStep.heatTransfer.length > 0
      ? iceGrowthStep.heatTransfer.reduce((sum, ht) => sum + ht.freezingFraction, 0) / 
        iceGrowthStep.heatTransfer.length
      : 0.5;

    const iceType = determineIceType(state.params.temperature, avgFreezingFraction);

    const newIceShape = updateIceShape(
      state.airfoilPoints,
      state.iceShapePoints,
      iceGrowthStep,
      iceType
    );

    let newThicknessArray: number[] = [];
    state.iceThicknessArray.forEach((current, i) => {
      const delta = iceGrowthStep.iceThicknessDelta[i] || 0;
      newThicknessArray.push(Math.max(0, current + delta));
    });

    if (state.params.temperature > -2) {
      const meltFactor = Math.min(0.8, (state.params.temperature + 2) / 10);
      newThicknessArray = newThicknessArray.map(t => Math.max(0, t * (1 - meltFactor * 0.3)));
    }

    if (state.params.waterContent < 10) {
      const sublimationRate = 0.05;
      newThicknessArray = newThicknessArray.map(t => Math.max(0, t * (1 - sublimationRate)));
    }

    const sheddingEvent = detectIceShedding(
      newThicknessArray,
      previousThickness,
      state.params,
      iceType
    );

    if (sheddingEvent && Date.now() - state.lastSheddingTime > 1000) {
      get().triggerSheddingSnapshot(sheddingEvent);
      
      const sheddingFactor = sheddingEvent.eventType === 'shedding' ? 0.4 : 0.8;
      newThicknessArray = newThicknessArray.map(t => t * sheddingFactor);
      
      set({
        sheddingEvents: [...state.sheddingEvents, sheddingEvent],
        lastSheddingTime: Date.now(),
        isShedding: true,
      });
    } else if (state.isShedding && Date.now() - state.lastSheddingTime > 2000) {
      set({ isShedding: false });
    }

    const finalAvgThickness = calculateAverageIceThickness(newThicknessArray);
    const performance = calculateAeroPerformance(finalAvgThickness, iceType, state.params.temperature);

    set({
      params: { ...state.params, time: state.params.time + scaledDt },
      previousThicknessArray: previousThickness,
      iceThicknessArray: newThicknessArray,
      iceThickness: finalAvgThickness,
      iceShapePoints: newIceShape,
      performance,
      collectionEfficiencies: iceGrowthStep.collectionEfficiencies,
      heatTransferResults: iceGrowthStep.heatTransfer,
      currentFreezingFraction: avgFreezingFraction,
    });
  },

  resetSimulation: () => {
    set({
      isRunning: false,
      params: initialParams,
      iceThicknessArray: initialIceThicknessArray,
      previousThicknessArray: initialIceThicknessArray,
      iceThickness: 0,
      iceShapePoints: initialAirfoil,
      performance: initialPerformance,
      collectionEfficiencies: [],
      heatTransferResults: [],
      currentFreezingFraction: 0.5,
      sheddingEvents: [],
      lastSheddingTime: 0,
      isShedding: false,
    });
  },

  saveSnapshot: async (name: string, isSheddingEvent: boolean = false, sheddingEventData?: any) => {
    const state = get();
    try {
      const endpoint = isSheddingEvent && sheddingEventData 
        ? '/api/snapshots/shedding' 
        : '/api/snapshots';
      
      const body = isSheddingEvent && sheddingEventData
        ? JSON.stringify({
            snapshot: {
              name,
              params: state.params,
              performance: state.performance,
              iceShape: state.iceShapePoints,
            },
            sheddingEvent: sheddingEventData,
          })
        : JSON.stringify({
            name,
            params: state.params,
            performance: state.performance,
            iceShape: state.iceShapePoints,
          });

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });

      if (response.ok) {
        await get().loadSnapshots();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },

  loadSnapshots: async () => {
    try {
      const response = await fetch('/api/snapshots');
      if (response.ok) {
        const result = await response.json();
        set({ snapshots: result.data || [] });
      }
    } catch {
      console.error('Failed to load snapshots');
    }
  },

  deleteSnapshot: async (id: number) => {
    try {
      const response = await fetch(`/api/snapshots/${id}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        await get().loadSnapshots();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },

  triggerSheddingSnapshot: async (event: IceSheddingEvent) => {
    const eventName = `${event.eventType === 'shedding' ? '脱落' : event.eventType === 'melting' ? '融化' : '升华'}_事件_${new Date().toLocaleTimeString()}`;
    
    const sheddingEventData = {
      eventType: event.eventType,
      iceMassLost: event.iceMassLost,
      thicknessReduction: event.thicknessReduction,
      liftRecovery: event.aeroImpact.liftRecovery,
      dragReduction: event.aeroImpact.dragReduction,
    };
    
    return await get().saveSnapshot(eventName, true, sheddingEventData);
  },
}));
