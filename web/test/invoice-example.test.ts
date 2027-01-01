import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { invoiceExample } from "@/lib/invoice-example";

describe("invoice example replay", () => {
  it("reproduces decision ids, timestamps and evidence hashes", async () => {
    const [a, b] = await Promise.all([invoiceExample(), invoiceExample()]);
    assert.deepEqual(a.evidence, b.evidence);
  });
  it("blocks the retry while the first transfer is unresolved", async () => {
    const e = await invoiceExample();
    assert.deepEqual(e.pending, {
      submissions: 1,
      committed: 1200,
      first: "GO",
      retry: "STOP",
    });
  });

  it("keeps a paid invoice blocked with one submission", async () => {
    const e = await invoiceExample();
    assert.equal(e.checked.state, "PAID");
    assert.equal(e.reviewed.verdict, "STOP");
    assert.equal(e.reviewed.submissions, 1);
  });

  it("releases the budget and links a replacement after confirmed failure", async () => {
    const e = await invoiceExample();
    assert.equal(e.failed.state, "CANCELLED");
    assert.equal(e.failed.committed, 0);
    assert.equal(e.failed.submissions, 1);
    assert.equal(e.replacement.verdict, "GO");
    assert.equal(e.replacement.linked, true);
    assert.equal(e.replacement.submissions, 2);
    assert.equal(e.replacement.committed, 1200);
  });
});
