import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planRecordsRoute} from '../packages/research/records-route.ts';

test('meeting and agenda discovery does not become a proceedings-only records search', () => {
  const mixed = 'Find Longmont City Council meetings agendas and supporting minutes or packets.';
  for (const question of [mixed, 'Find Longmont council meeting pages and minutes', 'Find Longmont agenda portal and supporting records']) {
    assert.equal(planRecordsRoute(question), null, question);
  }
  for (const question of ['Find Longmont council minutes mentioning "YMCA"', 'Find Longmont council proceedings about YMCA', 'Find Longmont records about YMCA', 'Search Longmont public records for agendas and minutes']) {
    assert.equal(planRecordsRoute(question)?.provider, 'longmont-public-records', question);
  }
  const portal = 'https://records.longmontcolorado.gov/publicaccessnextgen/search/fulltext/index.html';
  assert.equal(planRecordsRoute(mixed, [portal])?.trigger, 'operator-verified-portal');
});
