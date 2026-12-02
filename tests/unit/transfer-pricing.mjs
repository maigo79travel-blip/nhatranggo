import assert from "node:assert/strict";
import test from "node:test";
import { transferLegPrice } from "../../src/modules/travel/transfer-pricing.ts";

test("documented local and airport fares apply the night surcharge per vehicle per leg", () => {
  for (const route of ["CXR_NT_CENTER", "NT_CENTER_CXR", "NT_CENTER_DOC_LET"]) {
    for (const [time, fee] of [["05:59",50000],["06:00",0],["20:59",0],["21:00",50000],["00:00",50000],[undefined,0]]) {
      assert.deepEqual(transferLegPrice(route,250000,time), { basePrice:250000, nightSurcharge:fee,total:250000+fee });
    }
  }
});

test("intercity and unmatched routes preserve their published base price at night", () => {
  for (const route of ["NT_CENTER_DALAT","NT_CENTER_TUY_HOA","CXR_BAI_DAI","BAI_DAI_CXR","NEW_ROUTE"])
    assert.equal(transferLegPrice(route,180000,"23:59").total,180000);
});
