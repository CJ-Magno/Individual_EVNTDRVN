import assert from "node:assert/strict";
import test from "node:test";
import {
  daysUntilExpiration,
  getExpirationStatus,
  getExpiryBoundaries,
} from "../utils/expiration.js";

test("expiry boundaries advance by calendar month and clamp at month end", () => {
  const boundaries = getExpiryBoundaries(new Date(2026, 0, 31, 12));
  assert.deepEqual(boundaries, {
    today: "2026-01-31",
    oneMonth: "2026-02-28",
    twoMonths: "2026-03-31",
  });
});

test("products expiring within one month are expired, with a warning in month two", () => {
  const today = new Date(2026, 10, 27, 12);
  assert.equal(getExpirationStatus("2026-12-27", today), "expired");
  assert.equal(getExpirationStatus("2026-12-28", today), "warning");
  assert.equal(getExpirationStatus("2027-01-27", today), "warning");
  assert.equal(getExpirationStatus("2027-01-28", today), "good");
});

test("days until expiry are calendar-day based across month boundaries", () => {
  assert.equal(daysUntilExpiration("2026-12-01", new Date(2026, 10, 27, 12)), 4);
  assert.equal(daysUntilExpiration("2026-11-26", new Date(2026, 10, 27, 12)), -1);
});
