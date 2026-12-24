// Exercise the same uncompiled helpers used by CoffeeLog, with no browser dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../src/app.jsx'), 'utf8');
const body = source.slice(source.indexOf('function brewClock'), source.indexOf('const SaveTimer'));
const {brewPhase, readRecipe, brewPlan} = Function(body + '\nreturn {brewPhase,readRecipe,brewPlan};')();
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
