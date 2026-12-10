import assert from "node:assert/strict";
import test from "node:test";
import { legacyPlaceSuggestions, routeDistanceKm, validCoordinates } from "../../src/modules/travel/road-distance.ts";

test("driving distance comes from the routed path in metres", () => {
  assert.equal(routeDistanceKm({ code: "Ok", routes: [{ distance: 40484.6 }] }), 40.5);
  assert.equal(routeDistanceKm({ code: "NoRoute", routes: [] }), null);
  assert.equal(routeDistanceKm({ code: "Ok", routes: [{ distance: -100 }] }), null);
  assert.equal(routeDistanceKm({ code: "Ok", routes: [{ distance: 0 }] }), 0);
});

test("legacy location fallback returns only matching selectable places", () => {
  assert.deepEqual(legacyPlaceSuggestions("san bay cam ranh")[0].coordinates, [109.2194, 11.9981]);
  assert.deepEqual(legacyPlaceSuggestions("Nha Trang")[0].coordinates, [109.1967, 12.2388]);
  assert.deepEqual(legacyPlaceSuggestions("18 Phạm Văn Đồng"), []);
  assert.equal(validCoordinates([109.1967, 12.2388]), true);
  assert.equal(validCoordinates([Infinity, 1]), false);
  assert.equal(validCoordinates([10, 91]), false);
});
