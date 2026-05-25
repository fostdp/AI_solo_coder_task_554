import { IceParams, IcePoint, AeroPerformance } from '../../shared/types';

export interface WaterDroplet {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  diameter: number;
  mass: number;
}

export interface CollectionEfficiency {
  pointIndex: number;
  beta: number;
  collectedMass: number;
}

export interface HeatTransferResult {
  freezingFraction: number;
  iceGrowthRate: number;
  surfaceTemperature: number;
}

export interface IceGrowthStep {
  collectionEfficiencies: CollectionEfficiency[];
  heatTransfer: HeatTransferResult[];
  iceThicknessDelta: number[];
  timeStep: number;
}

const WATER_DENSITY = 1000;
const ICE_DENSITY = 917;
const AIR_VISCOSITY = 1.81e-5;
const FREEZING_TEMP = 273.15;
const LATENT_HEAT_FUSION = 334000;
const LATENT_HEAT_MELTING = 334000;
const SPECIFIC_HEAT_WATER = 4186;
const SPECIFIC_HEAT_ICE = 2100;
const THERMAL_CONDUCTIVITY_AIR = 0.026;
const HEAT_TRANSFER_COEFF = 150;
const MELTING_THRESHOLD_TEMP = 271.15;

export function generateAirfoilPoints(count: number = 100): IcePoint[] {
  const points: IcePoint[] = [];
  const m = 0.02;
  const p = 0.4;
  const t = 0.12;

  for (let i = 0; i <= count; i++) {
    const x = i / count;
    const y = calculateNACA4Digit(x, m, p, t);
    points.push({ x, y: y.upper });
  }

  for (let i = count - 1; i >= 0; i--) {
    const x = i / count;
    const y = calculateNACA4Digit(x, m, p, t);
    points.push({ x, y: y.lower });
  }

  return points;
}

function calculateNACA4Digit(
  x: number,
  m: number,
  p: number,
  t: number
): { upper: number; lower: number } {
  const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1015 * x * x * x * x);
  
  let yc: number;
  let dycdx: number;

  if (x <= p) {
    yc = (m / (p * p)) * (2 * p * x - x * x);
    dycdx = (2 * m / (p * p)) * (p - x);
  } else {
    yc = (m / ((1 - p) * (1 - p))) * ((1 - 2 * p) + 2 * p * x - x * x);
    dycdx = (2 * m / ((1 - p) * (1 - p))) * (p - x);
  }

  const theta = Math.atan(dycdx);

  return {
    upper: yc + yt * Math.cos(theta),
    lower: yc - yt * Math.cos(theta),
  };
}

export function initializeWaterDroplets(
  count: number,
  inletX: number = -0.5,
  minY: number = -0.2,
  maxY: number = 0.3,
  velocity: number = 50
): WaterDroplet[] {
  const droplets: WaterDroplet[] = [];
  
  for (let i = 0; i < count; i++) {
    const diameter = 20e-6 + Math.random() * 30e-6;
    const volume = (Math.PI / 6) * Math.pow(diameter, 3);
    
    droplets.push({
      id: i,
      x: inletX,
      y: minY + (maxY - minY) * (i / count),
      vx: velocity,
      vy: 0,
      diameter,
      mass: volume * WATER_DENSITY,
    });
  }
  
  return droplets;
}

export function calculateDropletTrajectory(
  droplet: WaterDroplet,
  airfoilPoints: IcePoint[],
  dt: number = 1e-5
): { impact: boolean; impactPoint: number | null; impactTime: number } {
  let time = 0;
  const maxTime = 0.05;
  let currentDroplet = { ...droplet };

  while (time < maxTime) {
    const Re = (WATER_DENSITY * currentDroplet.diameter * currentDroplet.vx) / AIR_VISCOSITY;
    const Cd = Re < 1000 ? 24 / Re : 0.44;
    
    const dragForceX = -0.5 * Cd * Math.PI * Math.pow(currentDroplet.diameter / 2, 2) * 
                       currentDroplet.vx * currentDroplet.vx;
    
    currentDroplet.vx += (dragForceX / currentDroplet.mass) * dt;
    currentDroplet.x += currentDroplet.vx * dt;
    currentDroplet.y += currentDroplet.vy * dt;

    for (let i = 0; i < airfoilPoints.length - 1; i++) {
      const p1 = airfoilPoints[i];
      const p2 = airfoilPoints[i + 1];
      
      if (lineIntersection(
        currentDroplet.x, currentDroplet.y,
        currentDroplet.x - currentDroplet.vx * dt, currentDroplet.y,
        p1.x, p1.y, p2.x, p2.y
      )) {
        return { impact: true, impactPoint: i, impactTime: time };
      }
    }

    if (currentDroplet.x > 1.5 || Math.abs(currentDroplet.y) > 0.5) {
      break;
    }

    time += dt;
  }

  return { impact: false, impactPoint: null, impactTime: time };
}

function lineIntersection(
  x1: number, y1: number, x2: number, y2: number,
  x3: number, y3: number, x4: number, y4: number
): boolean {
  const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
  if (Math.abs(denom) < 1e-10) return false;

  const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
  const ub = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / denom;

  return ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1;
}

export function calculateCollectionEfficiencies(
  airfoilPoints: IcePoint[],
  params: IceParams,
  dropletCount: number = 100
): CollectionEfficiency[] {
  const efficiencies: CollectionEfficiency[] = [];
  const droplets = initializeWaterDroplets(dropletCount);
  
  const impactCounts = new Array(airfoilPoints.length).fill(0);
  const collectedMassPerPoint = new Array(airfoilPoints.length).fill(0);
  
  let totalImpactingDroplets = 0;

  droplets.forEach(droplet => {
    const result = calculateDropletTrajectory(droplet, airfoilPoints);
    if (result.impact && result.impactPoint !== null) {
      impactCounts[result.impactPoint]++;
      collectedMassPerPoint[result.impactPoint] += droplet.mass;
      totalImpactingDroplets++;
    }
  });

  const waterContentFactor = params.waterContent / 100;
  
  for (let i = 0; i < airfoilPoints.length; i++) {
    const leadingEdgeIndex = Math.floor(airfoilPoints.length / 4);
    const distanceFromLE = Math.abs(i - leadingEdgeIndex) / (airfoilPoints.length / 2);
    const geometricFactor = Math.max(0, 1 - distanceFromLE * 1.5);
    
    const betaBase = impactCounts[i] > 0 
      ? (impactCounts[i] / dropletCount) * geometricFactor * waterContentFactor
      : geometricFactor * 0.1 * waterContentFactor;
    
    const tempCorrection = Math.max(0.3, 1 - Math.abs(params.temperature) / 30);
    const beta = betaBase * tempCorrection;

    efficiencies.push({
      pointIndex: i,
      beta: Math.min(1, beta),
      collectedMass: collectedMassPerPoint[i] * waterContentFactor,
    });
  }

  return efficiencies;
}

export function calculateHeatTransfer(
  collectionEfficiencies: CollectionEfficiency[],
  params: IceParams,
  currentIceThickness: number[]
): HeatTransferResult[] {
  const T_static = FREEZING_TEMP + params.temperature;
  const isAboveMelting = T_static >= MELTING_THRESHOLD_TEMP;
  
  const results: HeatTransferResult[] = [];

  collectionEfficiencies.forEach((ce, i) => {
    const thickness = currentIceThickness[i] || 0;
    
    const h_conv = HEAT_TRANSFER_COEFF + 500 * ce.beta;
    
    const LWC_factor = params.waterContent / 100;
    const massFlux = ce.collectedMass * ce.beta * 10 * LWC_factor + 0.0001;
    
    const Q_kinetic = 0.5 * massFlux * 100 * 100;
    const Q_sensible_water = massFlux * SPECIFIC_HEAT_WATER * (T_static - FREEZING_TEMP);
    const Q_sensible_air = h_conv * (FREEZING_TEMP - T_static);
    
    const totalHeatAvailable = Q_kinetic + Q_sensible_water + Q_sensible_air;
    
    let freezingFraction: number;
    let iceGrowthRate: number;
    let meltingRate = 0;
    
    if (params.temperature < -10) {
      freezingFraction = 0.8 + (Math.abs(params.temperature) - 10) / 100;
    } else if (params.temperature < -5) {
      freezingFraction = 0.7 + (Math.abs(params.temperature) - 5) / 50;
    } else if (params.temperature < 0) {
      freezingFraction = 0.5 + Math.abs(params.temperature) / 50;
    } else {
      freezingFraction = Math.max(0, 0.5 - params.temperature / 20);
    }
    
    if (isAboveMelting && thickness > 0) {
      const excessHeat = Math.max(0, totalHeatAvailable);
      const maxMeltingMass = excessHeat / LATENT_HEAT_MELTING;
      meltingRate = Math.min(thickness * ICE_DENSITY, maxMeltingMass * 0.001);
      freezingFraction = Math.max(0, freezingFraction - meltingRate * 10);
    }
    
    const MVD_factor = 0.0005;
    const tempFactor = Math.max(0.1, 1 - Math.abs(params.temperature) / 40);
    iceGrowthRate = MVD_factor * LWC_factor * ce.beta * tempFactor;
    
    if (params.temperature > -2) {
      const meltFactor = Math.min(1, (params.temperature + 2) / 5);
      iceGrowthRate *= (1 - meltFactor * 0.8);
    }

    results.push({
      freezingFraction: Math.max(0, Math.min(1, freezingFraction)),
      iceGrowthRate: Math.max(0, iceGrowthRate),
      surfaceTemperature: FREEZING_TEMP - (1 - freezingFraction) * 5,
    });
  });

  return results;
}

export function updateIceShape(
  airfoilPoints: IcePoint[],
  currentIceShape: IcePoint[],
  iceGrowthStep: IceGrowthStep,
  iceType: 'rime' | 'glaze'
): IcePoint[] {
  const newIceShape: IcePoint[] = [];
  
  airfoilPoints.forEach((point, i) => {
    const thicknessDelta = iceGrowthStep.iceThicknessDelta[i] || 0;
    const currentIcePoint = currentIceShape[i] || point;
    
    const leadingEdgeIndex = Math.floor(airfoilPoints.length / 4);
    const distanceFromLE = Math.abs(i - leadingEdgeIndex) / (airfoilPoints.length / 2);
    const distributionFactor = Math.max(0.1, 1 - distanceFromLE);
    
    let growthAmount = thicknessDelta * distributionFactor;
    
    if (iceType === 'glaze') {
      growthAmount *= (1 + 0.2 * Math.sin(i * 0.2));
    }
    
    const isUpperSurface = i < airfoilPoints.length / 2;
    
    newIceShape.push({
      x: currentIcePoint.x - growthAmount * 0.5,
      y: currentIcePoint.y + (isUpperSurface ? 1 : -1) * growthAmount * 0.8,
    });
  });

  return newIceShape;
}

export function performIceGrowthTimeStep(
  airfoilPoints: IcePoint[],
  currentIceShape: IcePoint[],
  params: IceParams,
  currentIceThickness: number[],
  dt: number
): IceGrowthStep {
  const collectionEfficiencies = calculateCollectionEfficiencies(airfoilPoints, params, 100);
  
  const heatTransfer = calculateHeatTransfer(collectionEfficiencies, params, currentIceThickness);
  
  const iceThicknessDelta: number[] = [];
  heatTransfer.forEach((ht, i) => {
    const thicknessChange = ht.iceGrowthRate * dt;
    iceThicknessDelta.push(thicknessChange);
  });

  return {
    collectionEfficiencies,
    heatTransfer,
    iceThicknessDelta,
    timeStep: dt,
  };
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

const SHEDDING_THRESHOLD_THICKNESS = 0.06;
const SHEDDING_TEMPERATURE_THRESHOLD = -3;

export function detectIceShedding(
  currentThickness: number[],
  previousThickness: number[],
  params: IceParams,
  iceType: 'rime' | 'glaze'
): IceSheddingEvent | null {
  const avgCurrentThickness = calculateAverageIceThickness(currentThickness);
  const avgPreviousThickness = calculateAverageIceThickness(previousThickness);
  
  if (avgPreviousThickness === 0) return null;
  
  const thicknessReduction = avgPreviousThickness - avgCurrentThickness;
  const reductionRatio = avgPreviousThickness > 0 ? thicknessReduction / avgPreviousThickness : 0;
  
  const aboveSheddingTemp = params.temperature > SHEDDING_TEMPERATURE_THRESHOLD;
  const aboveSheddingThickness = avgPreviousThickness > SHEDDING_THRESHOLD_THICKNESS;
  const significantLoss = reductionRatio > 0.15;
  
  let eventType: 'shedding' | 'melting' | 'sublimation' | null = null;
  
  if (aboveSheddingThickness && aboveSheddingTemp && significantLoss) {
    eventType = 'shedding';
  } else if (params.temperature > 0 && thicknessReduction > 0.001) {
    eventType = 'melting';
  } else if (params.waterContent < 10 && thicknessReduction > 0.0005) {
    eventType = 'sublimation';
  }
  
  if (eventType) {
    const iceMassLost = thicknessReduction * ICE_DENSITY * 10;
    const liftRecovery = Math.min(0.3, reductionRatio * 0.4);
    const dragReduction = Math.min(0.5, reductionRatio * 0.6);
    
    return {
      eventType,
      timestamp: Date.now(),
      iceMassLost,
      thicknessReduction,
      aeroImpact: {
        liftRecovery,
        dragReduction,
      },
    };
  }
  
  return null;
}

export function determineIceType(temperature: number, freezingFraction: number): 'rime' | 'glaze' {
  if (temperature < -12 && freezingFraction > 0.8) {
    return 'rime';
  }
  if (temperature > -8 && freezingFraction < 0.7) {
    return 'glaze';
  }
  return temperature < -10 ? 'rime' : 'glaze';
}

export function calculateAeroPerformance(
  iceThickness: number,
  iceType: 'rime' | 'glaze',
  temperature: number
): AeroPerformance {
  const baseLift = 0.85;
  const baseDrag = 0.015;

  const dragPenaltyFactor = iceType === 'glaze' ? 2.5 : 1.5;
  const liftPenaltyFactor = iceType === 'glaze' ? 1.8 : 1.2;

  const normalizedThickness = Math.min(Math.max(0, iceThickness * 10), 1);

  let liftCoefficient = baseLift * (1 - normalizedThickness * liftPenaltyFactor * 0.3);
  let dragCoefficient = baseDrag * (1 + normalizedThickness * dragPenaltyFactor * 4);

  if (temperature > 0) {
    const waterFilmEffect = Math.min(0.15, temperature / 50);
    dragCoefficient *= (1 + waterFilmEffect);
    liftCoefficient *= (1 - waterFilmEffect * 0.5);
  }

  const liftDragRatio = liftCoefficient / dragCoefficient;

  return {
    iceType,
    iceThickness: Math.max(0, iceThickness * 1000),
    liftCoefficient: Math.round(liftCoefficient * 1000) / 1000,
    dragCoefficient: Math.round(dragCoefficient * 10000) / 10000,
    liftDragRatio: Math.round(liftDragRatio * 10) / 10,
  };
}

export function calculateAverageIceThickness(iceThicknessDelta: number[]): number {
  if (iceThicknessDelta.length === 0) return 0;
  return iceThicknessDelta.reduce((sum, val) => sum + val, 0) / iceThicknessDelta.length;
}

export function getLeadingEdgeThickness(iceThicknessArray: number[], airfoilLength: number): number {
  const leadingEdgeIndex = Math.floor(airfoilLength / 4);
  return iceThicknessArray[leadingEdgeIndex] || 0;
}
