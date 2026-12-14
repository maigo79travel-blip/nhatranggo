import assert from "node:assert/strict";
import test from "node:test";
import { transferLegPrice } from "../../src/modules/travel/transfer-pricing.ts";

test("documented local and airport fares apply the night surcharge per vehicle per leg", () => {
  for (const route of [
    "CXR_NT_CENTER",
    "NT_CENTER_CXR",
    "NT_CENTER_DOC_LET",
    "CXR_NT_NORTH",
    "CXR_NT_WEST",
    "NT_NORTH_VINWONDER",
    "NT_CENTER_BA_HO",
    "NT_CENTER_CITY_10H",
  ]) {
    for (const [time, fee] of [["05:59",50000],["06:00",0],["20:59",0],["21:00",50000],["00:00",50000],[undefined,0]]) {
      assert.deepEqual(transferLegPrice(route,250000,time), { basePrice:250000, nightSurcharge:fee,total:250000+fee });
    }
  }
});

test("intercity and unmatched routes preserve their published base price at night", () => {
  for (const route of [
    "NT_CENTER_DALAT",
    "NT_CENTER_TUY_HOA",
    "NT_CENTER_MUI_NE",
    "NT_CENTER_HCM",
    "HCM_MUI_NE",
    "CXR_BAI_DAI",
    "BAI_DAI_CXR",
    "NEW_ROUTE",
  ])
    assert.equal(transferLegPrice(route,180000,"23:59").total,180000);
});

test("assigning a category cannot create supplier terms for an undocumented route", () => {
  assert.equal(transferLegPrice("DYNAMIC_LOCAL_ROUTE", 300000, "22:30", "local").total, 300000);
  assert.equal(transferLegPrice("DYNAMIC_INTERCITY", 1500000, "22:30", "intercity").total, 1500000);
  assert.equal(transferLegPrice("CXR_BAI_DAI", 180000, "22:30", "airport").total, 180000);
});

test("round-trip sums both legs with no automatic discount", () => {
  const outLeg = transferLegPrice("CXR_NT_NORTH", 350000, "10:00", "airport");
  const inLeg = transferLegPrice("NT_NORTH_CXR", 350000, "22:00", "airport");
  assert.equal(outLeg.total + inLeg.total, 750000);
});
