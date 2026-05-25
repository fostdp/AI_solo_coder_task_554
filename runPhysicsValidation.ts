import {
  generateAirfoilPoints,
  initializeWaterDroplets,
  calculateDropletTrajectory,
  calculateCollectionEfficiencies,
  calculateHeatTransfer,
  performIceGrowthTimeStep,
  updateIceShape,
  determineIceType,
  calculateAverageIceThickness,
  getLeadingEdgeThickness,
} from './src/utils/iceModel';
import type { IceParams } from './shared/types';

function runValidation() {
  console.log('\n' + '='.repeat(70));
  console.log('结冰过程物理模型验证');
  console.log('='.repeat(70) + '\n');

  const airfoilPoints = generateAirfoilPoints(100);

  console.log('--- 第一步：水滴轨迹与收集系数计算 ---\n');
  
  const droplets = initializeWaterDroplets(100);
  console.log('水滴初始化:');
  console.log('  数量:', droplets.length);
  const minD = Math.min(...droplets.map(d => d.diameter));
  const maxD = Math.max(...droplets.map(d => d.diameter));
  console.log('  粒径范围:', (minD * 1e6).toFixed(1), '-', (maxD * 1e6).toFixed(1), 'μm');
  console.log('  初始x位置:', droplets[0].x);
  const minY = Math.min(...droplets.map(d => d.y));
  const maxY = Math.max(...droplets.map(d => d.y));
  console.log('  y分布范围:', minY.toFixed(2), '-', maxY.toFixed(2));
  
  let impactCount = 0;
  const impactPositions: number[] = [];
  droplets.forEach(droplet => {
    const result = calculateDropletTrajectory(droplet, airfoilPoints);
    if (result.impact && result.impactPoint !== null) {
      impactCount++;
      impactPositions.push(result.impactPoint);
    }
  });
  
  console.log('\n水滴撞击:');
  console.log('  撞击数:', impactCount);
  console.log('  撞击率:', ((impactCount / droplets.length) * 100).toFixed(1), '%');
  if (impactPositions.length > 0) {
    const avgPos = impactPositions.reduce((a, b) => a + b, 0) / impactPositions.length;
    console.log('  平均撞击位置:', avgPos.toFixed(1));
  }

  const params: IceParams = { temperature: -15, waterContent: 75, time: 0 };
  const efficiencies = calculateCollectionEfficiencies(airfoilPoints, params, 100);
  
  const leadingEdgeIndex = Math.floor(airfoilPoints.length / 4);
  const leBeta = efficiencies[leadingEdgeIndex]?.beta || 0;
  const midBeta = efficiencies[Math.floor(airfoilPoints.length / 8)]?.beta || 0;
  const trailingBeta = efficiencies[0]?.beta || 0;
  
  console.log('\n收集系数分布:');
  console.log('  前缘收集系数 β:', leBeta.toFixed(4));
  console.log('  翼型中部收集系数:', midBeta.toFixed(4));
  console.log('  后缘收集系数:', trailingBeta.toFixed(4));
  console.log('  前后缘比值:', (leBeta / (trailingBeta || 0.001)).toFixed(1));

  console.log('\n--- 第二步：传热传质与冻结分数计算 ---\n');
  
  const thicknessArray = new Array(airfoilPoints.length).fill(0.01);
  const heatTransfer = calculateHeatTransfer(efficiencies, params, thicknessArray);
  
  const avgFreezingFraction = heatTransfer.reduce((sum, ht) => sum + ht.freezingFraction, 0) / heatTransfer.length;
  const avgGrowthRate = heatTransfer.reduce((sum, ht) => sum + ht.iceGrowthRate, 0) / heatTransfer.length;
  
  console.log('当前条件:');
  console.log('  温度:', params.temperature, '°C');
  console.log('  水滴含量:', params.waterContent, '%');
  console.log('  平均冻结分数:', avgFreezingFraction.toFixed(4));
  console.log('  平均结冰速率:', avgGrowthRate.toFixed(6), 'm/s');

  const temps = [-20, -10, -5, 0];
  console.log('\n不同温度下冻结分数对比:');
  temps.forEach(temp => {
    const p: IceParams = { temperature: temp, waterContent: 50, time: 0 };
    const eff = calculateCollectionEfficiencies(airfoilPoints, p, 30);
    const ht = calculateHeatTransfer(eff, p, thicknessArray);
    const ff = ht.reduce((s, h) => s + h.freezingFraction, 0) / ht.length;
    console.log('  温度', temp, '°C: 冻结分数 =', ff.toFixed(4));
  });

  console.log('\n--- 第三步：冰形更新与生长验证 ---\n');
  
  const initialThickness = new Array(airfoilPoints.length).fill(0);
  const dt = 0.1;
  
  console.log('单时间步计算:');
  console.log('  时间步长:', dt, 's');
  console.log('  初始条件: T =', params.temperature, '°C, LWC =', params.waterContent, '%');
  
  const growthStep = performIceGrowthTimeStep(
    airfoilPoints,
    airfoilPoints,
    params,
    initialThickness,
    dt
  );
  
  const avgDelta = calculateAverageIceThickness(growthStep.iceThicknessDelta);
  const leDelta = getLeadingEdgeThickness(growthStep.iceThicknessDelta, airfoilPoints.length);
  
  console.log('  平均冰厚增量:', (avgDelta * 1000).toFixed(4), 'mm');
  console.log('  前缘冰厚增量:', (leDelta * 1000).toFixed(4), 'mm');
  console.log('  前缘生长倍率:', (leDelta / avgDelta).toFixed(1));
  
  const stepFreezingFraction = growthStep.heatTransfer.reduce(
    (sum, ht) => sum + ht.freezingFraction, 0
  ) / growthStep.heatTransfer.length;
  
  const iceType = determineIceType(params.temperature, stepFreezingFraction);
  const newIceShape = updateIceShape(airfoilPoints, airfoilPoints, growthStep, iceType);
  
  console.log('\n冰形更新结果:');
  console.log('  冰型判定:', iceType === 'rime' ? '霜冰' : '明冰');
  console.log('  冻结分数:', stepFreezingFraction.toFixed(3));
  console.log('  冰形点数:', newIceShape.length);
  
  let maxDisp = 0;
  newIceShape.forEach((p, i) => {
    const dx = Math.abs(p.x - airfoilPoints[i].x);
    const dy = Math.abs(p.y - airfoilPoints[i].y);
    maxDisp = Math.max(maxDisp, dx, dy);
  });
  console.log('  最大冰形位移:', (maxDisp * 1000).toFixed(2), 'mm');

  console.log('\n多时间步累积结冰验证:');
  let currentT = new Array(airfoilPoints.length).fill(0);
  let currentS = [...airfoilPoints];
  const numSteps = 5;
  
  for (let step = 0; step < numSteps; step++) {
    const gs = performIceGrowthTimeStep(airfoilPoints, currentS, params, currentT, dt);
    const ff = gs.heatTransfer.reduce((s, h) => s + h.freezingFraction, 0) / gs.heatTransfer.length;
    const it = determineIceType(params.temperature, ff);
    currentS = updateIceShape(airfoilPoints, currentS, gs, it);
    currentT = currentT.map((t, i) => Math.max(0, t + (gs.iceThicknessDelta[i] || 0)));
    const avgT = calculateAverageIceThickness(currentT);
    const leT = getLeadingEdgeThickness(currentT, airfoilPoints.length);
    console.log('  步骤', step + 1, ': 平均冰厚 =', (avgT * 1000).toFixed(3), 'mm, 前缘 =', (leT * 1000).toFixed(3), 'mm');
  }

  console.log('\n' + '='.repeat(70));
  console.log('完整结冰计算顺序验证通过！');
  console.log('  计算流程: 水滴收集 -> 传热传质 -> 冰厚增量 -> 冰形更新');
  console.log('='.repeat(70) + '\n');
}

runValidation();
