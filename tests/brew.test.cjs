// Exercise the same uncompiled helpers used by CoffeeLog, with no browser dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../src/app.jsx'), 'utf8');
const body = source.slice(source.indexOf('function brewClock'), source.indexOf('const SaveTimer'));
const {brewPhase, readRecipe, brewPlan, waterProgress} = Function(body + '\nreturn {brewPhase,readRecipe,brewPlan,waterProgress};')();
const plan = {water:280, pour:100, drain:135};
const sample = 'Floral. Grind: 4.33, 19g, 201F water, 280g water by 1 min 40 sec, drain at 2 min 15 sec. Bright.';
assert.deepEqual(readRecipe(sample), {grind:'4.33', dose:'19', temp:'201°F', plan});
for (const line of [
  '280 g water by 1:40; Drain at 2:15',
  'POUR TO 280 GRAMS BY 100S.\nDRAIN BY 135s.',
  'Water: 280g at 1m40s, total time: 2m15s',
  'Pour 280g by 1 minute, 40 seconds; finish at 2 minutes 15 seconds',
  'Water 280g by 1:40 and drain at 2:15',
  '280 g water in 100s, finish at 2:15',
  'Total water: 280 g, pour time: 1:40, total time: 2:15',
  '280 g total by 100 seconds, drain at 2:15',
]) assert.deepEqual(readRecipe(line).plan, plan, line);
for (const line of [
  '', 'coffee 19g, 201F, drain at 2:15', '280g water by 1:40', '280g water by 1:40, drain at 1:40',
  '280g water by 1:40, drain at 1:30', '280g water by 1:65, drain at 3:00',
  '280g water by 1:40, drain 35s later', '280g water by 1:40, drain at 3:00 or 4:00',
  '280g water by 1:40, drain at 2:15, drain at 2:30', '19g by 1:40, drain at 2:15',
  'pour 50g by 0:30, pour 230g by 1:40, drain at 2:15',
  'bloom with 50g, pour to 280g by 1:40, drain at 2:15',
  '280g water by 1:40, do not drain at 2:15',
  '280g water by 1:40, drain after 2:15',
  '50g, 280g water by 1:40, drain at 2:15',
  'add 50g, 280g water by 1:40, drain at 2:15',
  'water: 300g, 280g water by 100s, drain at 135s',
  'pour time: 100s, drain at 135s',
  '0g water by 1:40, drain at 2:15', '-280g water by 1:40, drain at 2:15',
  '280g water by 0s, drain at 2:15', '280g water by 100, drain at 135',
  '280g water by 1:40, drain at 2:15, +50g',
]) assert.equal(readRecipe(line).plan, null, line);
for (const [ms,stage,left] of [
  [-2000,'Get ready',2],[-1000,'Get ready',1],[0,'Pour',100],
  [99999,'Pour',1],[100000,'Done pouring',35],[134999,'Done pouring',1],
  [135000,'Brew complete',0],[400000,'Brew complete',0]
]) {
  const phase = brewPhase(plan,ms);
  assert.equal(phase.stage,stage);
  assert.equal(phase.left,left);
}
assert.equal(brewPlan('1e2','1:40','2:15'), null);
console.log('Recipe, ambiguity, countdown, phase boundaries and suspended clock passed.');

const target = (p,ms) => waterProgress(p,ms).grams;
const minute = readRecipe('280g water by 1:00, drain at 1:35').plan;
for (const p of [minute, plan]) {
  for (const [ms,g] of [[-2000,0],[0,0],[500*p.pour,140],[1000*p.pour,280],[1000*p.drain,280],[1e7,280]]) {
    assert.equal(target(p,ms),g);
  }
}
for (const [ms,g] of [[999,0],[1000,5],[1999,5],[2000,9],[29000,135],[30000,140],[30999,140],[31000,145],[60000,280]]) assert.equal(target(minute,ms),g);
for (const dwell of ['rest for 20s','wait until 0:30','bloom for 20s','hold until 30s']) {
  for (const next of ['pour to 280g','add 220g','280g total']) {
    const p = readRecipe('Pour 60g by 10s, '+dwell+', '+next+' by 1:10, drain at 2:00').plan;
    assert.equal(p.water,280);
    for (const [time,g] of [[0,0],[5,30],[10,60],[22,60],[30,60],[50,170],[70,280],[90,280]]) {
      assert.equal(target(p,time*1000),g);
    }
    assert.equal(brewPhase(p,10000).stage,'Hold');
    assert.equal(brewPhase(p,30000).stage,'Pour');
  }
}
for (const step of ['wait until 5s','add 20g by 5s','pour to 10g by 15s','wait','rest for 100s','pour 20g by 30s','add 20g in 30s']) {
  assert.equal(readRecipe('Pour 60g by 10s, '+step+', pour to 280g by 1:10, drain at 2:00').plan,null,step);
}
console.log('Progressive water targets, boundaries, holds and ambiguous steps passed.');
