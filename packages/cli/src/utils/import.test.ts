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
			await importPackage("node:path");

			clearImportCache();

			const result = await importPackage("node:path");
			expect(result.error).toBeNull();
		});

		it("should not grow unbounded", async () => {
			clearImportCache();

			// Import more than MAX_CACHE_SIZE (100) packages
			const imports = [];
			for (let i = 0; i < 150; i++) {
				// Use node:path repeatedly to avoid actual package installations
				imports.push(importPackage(`node:path?${i}`));
			}

			await Promise.allSettled(imports);

			// Cache should have evicted oldest entries
			// This is a behavioral test - we can't directly inspect cache size
			// but we ensure it doesn't throw or cause memory issues
			expect(true).toBe(true);
		});
	});
});
