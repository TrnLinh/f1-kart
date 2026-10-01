import { describe, expect, it } from "vitest";
import { seasonLabel, creditMarkup, precisionLabel } from "../src/track/metadata.js";

describe("per-circuit evidence labels", () => {
  it("uses actual source and target season instead of assuming Spa's provider", () => {
    const layout = { targetSeason: 2027, geography: {},
      reconstruction: { label: "Coarse terrain / estimated landmarks" },
      credits: { label: "EA · OGL", url: "https://environment.data.gov.uk/", attributionUrl: "./track-data-attribution.txt" } };
    expect(seasonLabel(layout)).toBe("2027");
    expect(precisionLabel(layout)).toBe("Coarse terrain / estimated landmarks");
    const markup = creditMarkup(layout);
    expect(markup).toContain("EA · OGL");
    expect(markup).not.toContain("SPW");
    expect(markup).toContain('href="./track-data-attribution.txt"');
  });
  it("handles circuits without imagery or source credits", () => {
    expect(seasonLabel({})).toBe("");
    expect(creditMarkup({ geography: {} })).toBe("");
    expect(seasonLabel({ geography: { targetSeason: 2026 } })).toBe("2026");
  });
});
