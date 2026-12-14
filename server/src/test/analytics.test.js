import { describe, expect, it, vi } from "vitest";
import { aggregatePage, dateRangeMatch, escapeSearch, reportQuerySchema } from "../services/analytics.js";

describe("analytics query and aggregation helpers", () => {
  it("parses inclusive UTC date boundaries and bounded pagination", () => {
    const result = reportQuerySchema.safeParse({
      startDate: "2026-12-01",
      endDate: "2026-12-14",
      page: "2",
      limit: "25"
    });

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      startDate: new Date("2026-12-01T00:00:00.000Z"),
      endDate: new Date("2026-12-14T23:59:59.999Z"),
      page: 2,
      limit: 25
    });
    expect(dateRangeMatch("createdAt", result.data)).toEqual({
      createdAt: {
        $gte: new Date("2026-12-01T00:00:00.000Z"),
        $lte: new Date("2026-12-14T23:59:59.999Z")
      }
    });
  });

  it.each([
    { startDate: "2026-02-30" },
    { startDate: "2026-12-15", endDate: "2026-12-14" },
    { page: "0" },
    { limit: "101" }
  ])("rejects invalid date or pagination query %#", (query) => {
    expect(reportQuerySchema.safeParse(query).success).toBe(false);
  });

  it("escapes report searches before they are used in regular expressions", () => {
    expect(escapeSearch("UNIT.*[1]")).toBe("UNIT\\.\\*\\[1\\]");
  });

  it("uses a bounded aggregation facet and returns an empty page shape", async () => {
    const aggregate = vi.fn().mockResolvedValue([{ items: [], metadata: [] }]);
    const result = await aggregatePage({ aggregate }, [{ $match: { status: "ISSUED" } }], { page: 3, limit: 10 });

    expect(aggregate).toHaveBeenCalledWith([
      { $match: { status: "ISSUED" } },
      { $facet: { items: [{ $skip: 20 }, { $limit: 10 }], metadata: [{ $count: "total" }] } }
    ]);
    expect(result).toEqual({ items: [], pagination: { page: 3, limit: 10, total: 0, pages: 0 } });
  });
});
