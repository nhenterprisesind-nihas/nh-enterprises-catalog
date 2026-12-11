import assert from "node:assert/strict";
import test from "node:test";
import { encodeOrderNumberPathSegment } from "../lib/order-number-url";

test("encodes special characters and preserves mixed-case order numbers", () => {
  const orderNumber = "Nh-AbC/OrdEr #42%+";
  const pathSegment = encodeOrderNumberPathSegment(orderNumber);

  assert.equal(pathSegment, "Nh-AbC%2FOrdEr%20%2342%25%2B");
  assert.equal(decodeURIComponent(pathSegment), orderNumber);
});
