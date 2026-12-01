import { describe, expect, it, vi } from "vitest";
import { isZugferdError, ZugferdError } from "./error";

describe("ZugferdError", () => {
	it("creates an error with code, reason, and metadata", () => {
		const error = new ZugferdError({
			code: "TEST_E001",
			reason: "Something failed",
			fix: "Do the thing",
			docs: "https://example.com/test_e001",
			data: { id: "x" },
			cause: new Error("root"),
			sources: ["a.xml:1:2"],
		});

		expect(error).toBeInstanceOf(Error);
		expect(error.name).toBe("ZugferdError");
		expect(error.code).toBe("TEST_E001");
		expect(error.reason).toBe("Something failed");
		expect(error.message).toBe("Something failed");
		expect(error.fix).toBe("Do the thing");
		expect(error.docs).toBe("https://example.com/test_e001");
		expect(error.data).toEqual({ id: "x" });
		expect(error.sources).toEqual(["a.xml:1:2"]);
		expect(error.cause).toBeInstanceOf(Error);
	});

	it("serializes to JSON with plain cause details", () => {
		const cause = new Error("root");
		const error = new ZugferdError({
			code: "TEST_E002",
			reason: "Failed",
			cause,
		});

		const json = error.toJSON();

		expect(json.name).toBe("ZugferdError");
		expect(json.code).toBe("TEST_E002");
		expect(json.reason).toBe("Failed");
		expect(json.cause).toMatchObject({
			name: "Error",
			message: "root",
		});
		expect(json.stack).toEqual(error.stack);
	});

	it("reports through context reporters via from()", () => {
		const reporter = vi.fn();
		const ctx = {
			options: {
				diagnostics: {
					reporters: [reporter],
				},
			},
		} as any;

		const error = new ZugferdError({
			code: "TEST_E003",
			reason: "Reported",
		});

		const result = ZugferdError.from(ctx, error);

		expect(result).toBe(error);
		expect(reporter).toHaveBeenCalledTimes(1);
		expect(reporter).toHaveBeenCalledWith(error);
	});
});

describe("isZugferdError", () => {
	it("returns true for ZugferdError instances", () => {
		const error = new ZugferdError({
			code: "TEST_E004",
			reason: "ok",
		});

		expect(isZugferdError(error)).toBe(true);
	});

	it("returns true for error-like objects with code and reason", () => {
		const error = Object.assign(new Error("x"), {
			code: "X",
			reason: "y",
		});

		expect(isZugferdError(error)).toBe(true);
	});

	it("returns false for non-diagnostic values", () => {
		expect(isZugferdError(new Error("x"))).toBe(false);
		expect(isZugferdError({ code: "X" })).toBe(false);
		expect(isZugferdError(null)).toBe(false);
	});
});
