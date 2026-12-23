// The one test that runs the real renderer (image.test.ts mocks it): @vercel/og 1.0.3 passed
// every mocked test and then failed to load on Vercel ('Dynamic require of "fs" is not supported').
import { ImageResponse } from "@vercel/og";
import { describe, expect, it } from "vitest";
import { TWOFER } from "../../src/activations/fixtures.ts";
import { activationImage } from "./image.ts";

describe("@vercel/og", () => {
  it("draws the preview image as a PNG", async () => {
    const response = new ImageResponse(activationImage(TWOFER), { width: 1200, height: 630 });
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(String.fromCharCode(...bytes.slice(1, 4))).toBe("PNG");
  }, 30_000);
});
