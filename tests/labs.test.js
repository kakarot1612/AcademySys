import test from 'node:test';
import assert from 'node:assert/strict';
import { Network } from '../client/src/sim/index.js';
import { labs } from '../client/src/content/labs/index.js';

test('labs catalog contains 17 valid labs (6 ENCOR, 6 ENARSI, 5 SECPLUS)', () => {
  assert.equal(labs.length, 17);
  const encor = labs.filter((l) => l.exam === 'ENCOR');
  const enarsi = labs.filter((l) => l.exam === 'ENARSI');
  const secplus = labs.filter((l) => l.exam === 'SECPLUS');
  assert.equal(encor.length, 6, `Expected 6 ENCOR labs, got ${encor.length}`);
  assert.equal(enarsi.length, 6, `Expected 6 ENARSI labs, got ${enarsi.length}`);
  assert.equal(secplus.length, 5, `Expected 5 SECPLUS labs, got ${secplus.length}`);

  const ids = new Set();
  for (const lab of labs) {
    assert.ok(lab.id && !ids.has(lab.id), `Duplicate or missing lab id: ${lab.id}`);
    ids.add(lab.id);
    assert.ok(lab.topicId, `${lab.id}: missing topicId`);
    assert.ok(lab.title, `${lab.id}: missing title`);
    assert.ok(Array.isArray(lab.tasks) && lab.tasks.length > 0, `${lab.id}: missing tasks`);
    assert.ok(lab.solution && Object.keys(lab.solution).length > 0, `${lab.id}: missing solution`);
  }
});

for (const lab of labs) {
  test(`Lab [${lab.exam}] ${lab.id}: fails initially, passes 100% after solution`, () => {
    const net = new Network(lab.topology, lab.initialConfig);

    // 1. Verify at least one check fails initially (lab is not already solved)
    const initialResults = [];
    for (const task of lab.tasks) {
      for (const check of task.checks) {
        initialResults.push({ taskId: task.id, check, res: net.evaluate(check) });
      }
    }
    const initialFails = initialResults.filter((r) => !r.res.pass);
    assert.ok(
      initialFails.length > 0,
      `${lab.id}: expected at least one check to fail initially, but all ${initialResults.length} passed!`
    );

    // 2. Apply solution configs
    for (const [devId, cfg] of Object.entries(lab.solution)) {
      assert.ok(net.device(devId), `${lab.id}: solution references unknown device ${devId}`);
      net.loadConfig(devId, cfg);
    }

    // 3. Verify EVERY check in EVERY task passes
    const failures = [];
    for (const task of lab.tasks) {
      for (let i = 0; i < task.checks.length; i++) {
        const check = task.checks[i];
        const res = net.evaluate(check);
        if (!res.pass) {
          failures.push(`  - [${task.id}#${i + 1}] (${check.type} on ${check.device || 'net'}): ${res.detail}`);
        }
      }
    }

    assert.equal(
      failures.length,
      0,
      `${lab.id}: ${failures.length} check(s) failed after applying solution:\n${failures.join('\n')}`
    );
  });
}
