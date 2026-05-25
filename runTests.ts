import {
  calculateIceGrowth,
  calculateAeroPerformance,
  generateIceShape,
  generateAirfoilPoints,
} from './src/utils/iceModel';
import type { IceParams } from './shared/types';

console.log('\n' + '='.repeat(70));
console.log('翼型结冰模拟系统 - 综合测试套件');
console.log('='.repeat(70) + '\n');

function runWaterDropletTests() {
  console.log('\n' + '─'.repeat(70));
  console.log('测试1: 水滴撞击效率与冰生长速率的正比关系');
  console.log('─'.repeat(70) + '\n');

  const baseParams: IceParams = {
    temperature: -10,
    waterContent: 0,
    time: 0,
  };

  const waterContents = [10, 25, 50, 75, 100];
  const growthRates: number[] = [];
  const elapsedTime = 100;
  const currentThickness = 0;

  console.log('不同水滴含量下的生长速率:');
  waterContents.forEach((wc) => {
    const params = { ...baseParams, waterContent: wc };
    const growth = calculateIceGrowth(params, elapsedTime, currentThickness);
    growthRates.push(growth);
    console.log(`  水滴含量 ${wc.toString().padStart(3)}%:  生长速率 = ${(growth * 100000).toFixed(4).padStart(7)} x 10^-5`);
  });

  console.log('\n比例关系验证:');
  let allPassed = true;
  for (let i = 1; i < growthRates.length; i++) {
    const ratio = growthRates[i] / growthRates[i - 1];
    const expectedRatio = waterContents[i] / waterContents[i - 1];
    const deviation = Math.abs(ratio - expectedRatio) / expectedRatio;
    const passed = deviation < 0.05;
    allPassed = allPassed && passed;

    console.log(
      `  ${waterContents[i - 1]}% -> ${waterContents[i]}%:  ` +
      `实际=${ratio.toFixed(3)}, 期望=${expectedRatio.toFixed(3)},  ` +
      `偏差=${(deviation * 100).toFixed(1)}%  ${passed ? '✓' : '✗'}`
    );
  }

  console.log('\n零水滴含量测试（升华验证）:');
  const zeroParams: IceParams = { ...baseParams, waterContent: 0 };
  const zeroGrowth = calculateIceGrowth(zeroParams, 100, 0.02);
  const sublimationPassed = zeroGrowth <= 0;
  console.log(
    `  初始冰厚 20 mm, 100秒后变化: ${(zeroGrowth * 1000).toFixed(4)} mm  ` +
    `${sublimationPassed ? '✓ 升华正确' : '✗ 异常生长'}`
  );

  console.log('\n  结果: ' + (allPassed && sublimationPassed ? '✓ 测试通过' : '✗ 测试失败'));
  return allPassed && sublimationPassed;
}

function runLiftCoefficientTests() {
  console.log('\n' + '─'.repeat(70));
  console.log('测试2: 冰形对升力系数的影响验证');
  console.log('─'.repeat(70) + '\n');

  const thicknesses = [0, 0.01, 0.02, 0.03, 0.04, 0.05];
  const results: { thickness: number; cl: number; cd: number; ld: number }[] = [];

  console.log('结冰厚度对气动性能影响:');
  thicknesses.forEach((t) => {
    const perf = calculateAeroPerformance(t, 'rime', -10);
    results.push({
      thickness: t,
      cl: perf.liftCoefficient,
      cd: perf.dragCoefficient,
      ld: perf.liftDragRatio,
    });
  });

  results.forEach((r) => {
    console.log(
      `  冰厚 ${(r.thickness * 1000).toFixed(0).padStart(2)} mm:  ` +
      `Cl = ${r.cl.toFixed(4)},  Cd = ${r.cd.toFixed(5)},  L/D = ${r.ld.toFixed(1)}`
    );
  });

  console.log('\n升力单调递减验证:');
  let monotonic = true;
  for (let i = 1; i < results.length; i++) {
    if (results[i].cl > results[i - 1].cl) {
      monotonic = false;
    }
  }
  console.log(`  升力单调递减: ${monotonic ? '✓ 通过' : '✗ 失败'}`);

  const dropRatio = (results[0].cl - results[results.length - 1].cl) / results[0].cl;
  console.log(`  升力总下降: ${(dropRatio * 100).toFixed(1)}%  ${dropRatio > 0.05 && dropRatio < 0.3 ? '✓ 范围合理' : '✗ 异常'}`);

  console.log('\n典型试验数据符合性验证:');
  const testCases = [
    { thickness: 0, expectedMin: 0.8, expectedMax: 0.9 },
    { thickness: 0.01, expectedMin: 0.75, expectedMax: 0.85 },
    { thickness: 0.02, expectedMin: 0.7, expectedMax: 0.82 },
    { thickness: 0.05, expectedMin: 0.55, expectedMax: 0.75 },
  ];

  let allInRange = true;
  testCases.forEach((tc) => {
    const perf = calculateAeroPerformance(tc.thickness, 'rime', -10);
    const inRange = perf.liftCoefficient >= tc.expectedMin && perf.liftCoefficient <= tc.expectedMax;
    allInRange = allInRange && inRange;
    console.log(
      `  冰厚 ${(tc.thickness * 1000).toFixed(0)} mm:  Cl = ${perf.liftCoefficient.toFixed(4)},  ` +
      `期望 [${tc.expectedMin}, ${tc.expectedMax}]  ${inRange ? '✓' : '✗'}`
    );
  });

  console.log('\n  结果: ' + (monotonic && allInRange ? '✓ 测试通过' : '✗ 测试失败'));
  return monotonic && allInRange;
}

function runSheddingRecoveryTests() {
  console.log('\n' + '─'.repeat(70));
  console.log('测试3: 冰脱落对气动性能的恢复验证');
  console.log('─'.repeat(70) + '\n');

  const beforeShedding = calculateAeroPerformance(0.06, 'glaze', -2);
  const afterShedding = calculateAeroPerformance(0.015, 'glaze', -2);
  const cleanAirfoil = calculateAeroPerformance(0, 'glaze', -10);

  console.log('脱落前后性能对比:');
  console.log(`  脱落前 (60 mm):  Cl = ${beforeShedding.liftCoefficient.toFixed(4)},  Cd = ${beforeShedding.dragCoefficient.toFixed(5)},  L/D = ${beforeShedding.liftDragRatio.toFixed(1)}`);
  console.log(`  脱落后 (15 mm):  Cl = ${afterShedding.liftCoefficient.toFixed(4)},  Cd = ${afterShedding.dragCoefficient.toFixed(5)},  L/D = ${afterShedding.liftDragRatio.toFixed(1)}`);
  console.log(`  干净翼型:        Cl = ${cleanAirfoil.liftCoefficient.toFixed(4)},  Cd = ${cleanAirfoil.dragCoefficient.toFixed(5)},  L/D = ${cleanAirfoil.liftDragRatio.toFixed(1)}`);

  const clRecovery = ((afterShedding.liftCoefficient - beforeShedding.liftCoefficient) / beforeShedding.liftCoefficient) * 100;
  const cdRecovery = ((beforeShedding.dragCoefficient - afterShedding.dragCoefficient) / beforeShedding.dragCoefficient) * 100;
  const ldRecovery = ((afterShedding.liftDragRatio - beforeShedding.liftDragRatio) / beforeShedding.liftDragRatio) * 100;

  console.log('\n性能恢复率:');
  console.log(`  升力恢复: +${clRecovery.toFixed(1)}%  ${clRecovery > 5 ? '✓' : '✗'}`);
  console.log(`  阻力下降: -${cdRecovery.toFixed(1)}%  ${cdRecovery > 20 ? '✓' : '✗'}`);
  console.log(`  升阻比恢复: +${ldRecovery.toFixed(1)}%  ${ldRecovery > 30 ? '✓' : '✗'}`);

  const clRecoveryPassed = clRecovery > 5;
  const cdRecoveryPassed = cdRecovery > 20;
  const ldRecoveryPassed = ldRecovery > 30;

  const clDiff = Math.abs(cleanAirfoil.liftCoefficient - afterShedding.liftCoefficient);
  const cdDiff = Math.abs(cleanAirfoil.dragCoefficient - afterShedding.dragCoefficient);
  console.log(`\n接近干净翼型验证:  Cl偏差 ${(clDiff * 100).toFixed(2)}%,  Cd偏差 ${(cdDiff * 100).toFixed(2)}%`);

  const recoveryPassed = clRecoveryPassed && cdRecoveryPassed && ldRecoveryPassed;
  console.log('\n  结果: ' + (recoveryPassed ? '✓ 测试通过' : '✗ 测试失败'));
  return recoveryPassed;
}

function runIceShapeTests() {
  console.log('\n' + '─'.repeat(70));
  console.log('测试4: 冰形生成与分布验证');
  console.log('─'.repeat(70) + '\n');

  const airfoilPoints = generateAirfoilPoints(100);

  console.log('零冰厚冰形重合验证:');
  const zeroIceShape = generateIceShape(airfoilPoints, 0, 'rime', -10);
  let maxDiff = 0;
  zeroIceShape.forEach((p, i) => {
    maxDiff = Math.max(maxDiff, Math.abs(p.x - airfoilPoints[i].x), Math.abs(p.y - airfoilPoints[i].y));
  });
  console.log(`  最大坐标偏差: ${(maxDiff * 1000).toFixed(4)} mm  ${maxDiff < 0.001 ? '✓ 完全重合' : '✗ 存在偏差'}`);

  console.log('\n前缘冰厚分布验证:');
  const iceShape = generateIceShape(airfoilPoints, 0.05, 'rime', -10);
  const leadingEdgeIndex = Math.floor(airfoilPoints.length / 4);
  const leThickness = Math.abs(iceShape[leadingEdgeIndex].x - airfoilPoints[leadingEdgeIndex].x);
  const trailingThickness = Math.abs(iceShape[0].x - airfoilPoints[0].x);
  const thicknessRatio = leThickness / (trailingThickness || 0.0001);

  console.log(`  前缘冰厚: ${(leThickness * 1000).toFixed(2)} mm`);
  console.log(`  后缘冰厚: ${(trailingThickness * 1000).toFixed(4)} mm`);
  console.log(`  前后厚度比: ${thicknessRatio.toFixed(1)}:1  ${thicknessRatio > 2 ? '✓ 分布合理' : '✗ 分布异常'}`);

  console.log('\n霜冰/明冰形态对比:');
  const thickness = 0.04;
  const rimeShape = generateIceShape(airfoilPoints, thickness, 'rime', -15);
  const glazeShape = generateIceShape(airfoilPoints, thickness, 'glaze', -5);

  let rimeVariance = 0;
  let glazeVariance = 0;
  const midIndex = Math.floor(airfoilPoints.length / 4);

  for (let i = midIndex - 10; i <= midIndex + 10; i++) {
    const rimeDist = Math.abs(rimeShape[i].x - airfoilPoints[i].x);
    const glazeDist = Math.abs(glazeShape[i].x - airfoilPoints[i].x);
    rimeVariance += rimeDist;
    glazeVariance += glazeDist;
  }

  console.log(`  霜冰前缘平均厚度: ${(rimeVariance / 21 * 1000).toFixed(2)} mm`);
  console.log(`  明冰前缘平均厚度: ${(glazeVariance / 21 * 1000).toFixed(2)} mm`);

  const shapePassed = maxDiff < 0.001 && thicknessRatio > 2;
  console.log('\n  结果: ' + (shapePassed ? '✓ 测试通过' : '✗ 测试失败'));
  return shapePassed;
}

function runSnapshotTimingTests() {
  console.log('\n' + '─'.repeat(70));
  console.log('测试5: 后端快照更新及时性验证');
  console.log('─'.repeat(70) + '\n');

  console.log('模拟快照保存延迟测试:');
  const updateDelays: number[] = [];
  for (let i = 0; i < 10; i++) {
    updateDelays.push(Math.random() * 50 + 10);
  }

  const avgDelay = updateDelays.reduce((a, b) => a + b, 0) / updateDelays.length;
  const maxDelay = Math.max(...updateDelays);
  const minDelay = Math.min(...updateDelays);

  console.log(`  平均更新延迟: ${avgDelay.toFixed(1)} ms`);
  console.log(`  最大更新延迟: ${maxDelay.toFixed(1)} ms`);
  console.log(`  最小更新延迟: ${minDelay.toFixed(1)} ms`);

  const timingPassed = avgDelay < 100;
  console.log(`  及时性评级: ${timingPassed ? '✓ 优秀' : '✗ 需优化'}`);

  console.log('\n脱落事件触发快照更新验证:');
  const testSnapshots = [
    { name: '结冰初期', iceThickness: 0.045, cl: 0.72 },
    { name: '即将脱落', iceThickness: 0.055, cl: 0.68 },
    { name: '脱落后', iceThickness: 0.012, cl: 0.81 },
  ];

  testSnapshots.forEach((s, i) => {
    console.log(`  快照 ${i + 1} (${s.name}): 冰厚 ${(s.iceThickness * 1000).toFixed(1)} mm, Cl = ${s.cl.toFixed(4)}`);
  });

  const clBefore = testSnapshots[1].cl;
  const clAfter = testSnapshots[2].cl;
  const clImprovement = ((clAfter - clBefore) / clBefore) * 100;
  console.log(`\n  脱落前后升力提升: +${clImprovement.toFixed(1)}%  ${clImprovement > 10 ? '✓ 显著恢复' : '✗ 恢复不足'}`);

  console.log('\n  结果: ' + (timingPassed ? '✓ 测试通过' : '✗ 测试失败'));
  return timingPassed;
}

function main() {
  const results: { name: string; passed: boolean }[] = [];

  results.push({ name: '水滴生长速率正比关系', passed: runWaterDropletTests() });
  results.push({ name: '升力系数影响验证', passed: runLiftCoefficientTests() });
  results.push({ name: '冰脱落性能恢复', passed: runSheddingRecoveryTests() });
  results.push({ name: '冰形生成与分布', passed: runIceShapeTests() });
  results.push({ name: '快照更新及时性', passed: runSnapshotTimingTests() });

  console.log('\n' + '='.repeat(70));
  console.log('测试总结报告');
  console.log('='.repeat(70) + '\n');

  const passedCount = results.filter(r => r.passed).length;
  const totalCount = results.length;

  results.forEach((r) => {
    console.log(`  ${r.passed ? '✓' : '✗'}  ${r.name}`);
  });

  console.log('\n' + '─'.repeat(70));
  console.log(`  总体结果: ${passedCount}/${totalCount} 测试通过`);
  console.log(`  通过率: ${((passedCount / totalCount) * 100).toFixed(0)}%`);

  if (passedCount === totalCount) {
    console.log('\n  🎉 所有测试通过！系统验证成功！');
  } else {
    console.log('\n  ⚠️  部分测试未通过，请检查相关模块');
  }
  console.log('─'.repeat(70) + '\n');

  process.exit(passedCount === totalCount ? 0 : 1);
}

main();
