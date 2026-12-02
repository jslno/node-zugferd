import { describe, expect, it } from "vitest";
import { clearImportCache, importPackage } from "./import";

describe("importPackage", () => {
	describe("cache management", () => {
		it("should cache successful imports", async () => {
			const result1 = await importPackage("node:fs");
			const result2 = await importPackage("node:fs");

			// Both should succeed
			expect(result1.error).toBeNull();
			expect(result2.error).toBeNull();

			// Should return the same promise (cached)
			expect(result1).toBe(result2);
		});

		it("should clear cache when requested", async () => {
			const firstPromise = importPackage("node:path");
			const firstResult = await firstPromise;
			expect(firstResult.error).toBeNull();

			clearImportCache();

			const secondPromise = importPackage("node:path");
			const secondResult = await secondPromise;
			expect(secondResult.error).toBeNull();

			// Clearing the cache should produce a fresh promise rather than the cached one
			expect(secondPromise).not.toBe(firstPromise);
		});

		it("should not grow unbounded", async () => {
			clearImportCache();

			// Save a promise for a valid import that should eventually be evicted
			const originalPromise = importPackage("node:fs");
			const originalResult = await originalPromise;
			expect(originalResult.error).toBeNull();

			// Import more than MAX_CACHE_SIZE (100) packages so the oldest entry is evicted
			const imports = [];
			for (let i = 0; i < 150; i++) {
				// Use node:path repeatedly to avoid actual package installations
				imports.push(importPackage(`node:path?${i}`));
			}
			await Promise.allSettled(imports);

			// The original promise should have been evicted, so a new import returns a different promise
			const reimportPromise = importPackage("node:fs");
			const reimportResult = await reimportPromise;
			expect(reimportResult.error).toBeNull();
			expect(reimportPromise).not.toBe(originalPromise);
		});
	});
});
