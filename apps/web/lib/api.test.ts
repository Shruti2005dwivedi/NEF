import { describe, expect, it } from "vitest";
import { dateLabel, post } from "./api";

describe("request helpers", () => {
  it("preserves JSON fields in a POST", () => {
    expect(post({ days: 3 })).toEqual({ method: "POST", body: '{"days":3}' });
  });

  it("accepts naive UTC timestamps from the database", () => {
    expect(dateLabel("2026-10-12T08:30:00", "en")).toBe(dateLabel("2026-10-12T08:30:00Z", "en"));
  });
});
