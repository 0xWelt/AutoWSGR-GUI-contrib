const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// 后端仅接受普通和改造形态的源 ID。以下四个特殊形态的源 ID 使用前缀 18。
const excludedVariants = new Set([8007, 8009, 8111, 8116]);
const attributes = ['airDef', 'atk', 'def', 'torpedo'];

function checkShipData(manifest, records) {
  assert.ok(Array.isArray(manifest.ships) && manifest.ships.length > 0, '舰船清单为空');
  assert.equal(manifest.counts.ships, manifest.ships.length, '清单声明数量与实际舰船数不符');
  const ships = new Map();
  for (const ship of manifest.ships) {
    assert.ok(Number.isSafeInteger(ship.id) && ship.id > 0, `无效的舰船 ID ${ship.id}`);
    assert.ok(!ships.has(ship.id), `重复的舰船 ID ${ship.id}`);
    ships.set(ship.id, ship);
  }
  for (const id of excludedVariants) {
    assert.equal(ships.get(id)?.variant, 'special', `强化例外必须对应特殊舰船 ${id}`);
  }

  assert.ok(Array.isArray(records) && records.length > 0, '强化表必须是非空数组');
  const byShip = new Map();
  for (const record of records) {
    // 与 AutoWSGR 的 source_to_canonical_ship_id 一致。舰名允许重名和改造前后共用。
    assert.deepEqual(
      Object.keys(record ?? {}).sort(),
      ['id', 'strengthenLevelUpExp', 'strengthenMax', 'strengthenSupply', 'title'],
      '强化记录字段与后端契约不符',
    );
    const { id, title, strengthenLevelUpExp } = record;
    const prefix = Math.floor(id / 1_000_000);
    const index = Math.floor(id / 100) % 10_000;
    assert.ok(
      Number.isSafeInteger(id) && (prefix === 10 || prefix === 11) && index > 0 && index < 1000,
      `无效的强化源 ID ${id}`,
    );
    const shipId = (prefix - 10) * 1000 + index;
    assert.ok(!byShip.has(shipId), `重复的强化舰船 ID ${shipId}`);
    assert.ok(typeof title === 'string' && title.trim(), `强化记录 ${id} 缺少名称`);
    assert.ok(
      Number.isSafeInteger(strengthenLevelUpExp) && strengthenLevelUpExp > 0,
      `强化记录 ${id} 每级经验必须是正整数`,
    );
    for (const field of ['strengthenSupply', 'strengthenMax']) {
      const values = record[field];
      assert.deepEqual(Object.keys(values ?? {}).sort(), attributes, `${id} ${field} 属性不完整`);
      for (const key of attributes) {
        assert.ok(
          Number.isSafeInteger(values[key]) && values[key] >= 0,
          `${id} ${field}.${key} 必须是非负整数`,
        );
      }
    }
    byShip.set(shipId, title);
  }

  const missing = [...ships.values()]
    .filter(ship => !excludedVariants.has(ship.id) && !byShip.has(ship.id))
    .map(ship => `${ship.id} ${ship.name}`);
  const extra = [...byShip]
    .filter(([id]) => !ships.has(id) || excludedVariants.has(id))
    .map(([id, title]) => `${id} ${title}`);
  assert.ok(
    !missing.length && !extra.length,
    `强化表缺少 [${missing.join('、')}]，多出 [${extra.join('、')}]`,
  );
}

if (require.main === module) {
  const root = path.join(__dirname, '..', 'resource');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'ship-library/manifest.json'), 'utf8'));
  const source = process.argv[2] ?? path.join(root, 'strengthen.json');
  const records = JSON.parse(fs.readFileSync(source, 'utf8'));
  checkShipData(manifest, records);
  console.log(`舰船 ${manifest.ships.length}，强化记录 ${records.length}，特殊形态 ${excludedVariants.size}`);
}

module.exports = { checkShipData };
