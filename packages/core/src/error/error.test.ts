import { describe, expect, it, vi } from "vitest";
import { isZugferdError, ZugferdError } from "./error";

describe("ZugferdError", () => {
	describe("basic functionality", () => {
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

	describe("circular cause handling", () => {
		it("should handle circular error causes without infinite recursion", () => {
			const error1 = new Error("Error 1");
			const error2 = new Error("Error 2");
			const error3 = new Error("Error 3");

			// Create a circular reference chain
			error1.cause = error2;
			error2.cause = error3;
			error3.cause = error1;

			const zugferdError = new ZugferdError({
				code: "TEST_ERROR",
				reason: "Test error with circular cause",
				cause: error1,
			});

			// Should not throw, should serialize without infinite loop
			expect(() => zugferdError.toJSON()).not.toThrow();
			const json = zugferdError.toJSON();

			expect(json).toBeDefined();
			expect(json.code).toBe("TEST_ERROR");
			expect(json.reason).toBe("Test error with circular cause");
			expect(json.cause).toBeDefined();
		});

		it("should handle self-referencing error cause", () => {
			const error = new Error("Self-referencing error");
			error.cause = error;

			const zugferdError = new ZugferdError({
				code: "SELF_REF_ERROR",
				reason: "Self-referencing error",
				cause: error,
			});

			expect(() => zugferdError.toJSON()).not.toThrow();
			const json = zugferdError.toJSON();

			expect(json.cause).toBeDefined();
			// When an error references itself, the second level should detect the cycle
			const causeSerialized = json.cause as any;
			if (causeSerialized && typeof causeSerialized === "object") {
				// The cause's cause should be marked as circular
				expect(causeSerialized.cause?.circular).toBe(true);
			}
		});

		it("should handle deeply nested error chains", () => {
			let currentError: Error | undefined = new Error("Deep error");
			const originalError = currentError;

			// Create a 100-deep chain
			for (let i = 0; i < 100; i++) {
				const nextError = new Error(`Error ${i}`);
				currentError.cause = nextError;
				currentError = nextError;
			}

			const zugferdError = new ZugferdError({
				code: "DEEP_ERROR",
				reason: "Deep error chain",
				cause: originalError,
			});

			expect(() => zugferdError.toJSON()).not.toThrow();
			const json = zugferdError.toJSON();

			expect(json.cause).toBeDefined();
		});

		it("should serialize nested ZugferdError cause chains via JSON.stringify", () => {
			const zugferdError1 = new ZugferdError({
				code: "NESTED_1",
				reason: "Nested error 1",
			});

			const plainError = new Error("plain error");

			// Create a cycle: ZugferdError -> plain Error -> ZugferdError
			zugferdError1.cause = plainError;
			plainError.cause = zugferdError1;

			// JSON.stringify must not throw despite the cycle
			expect(() => JSON.stringify(zugferdError1)).not.toThrow();
		});

		it("should serialize nested ZugferdError wrapping plain Error cycle via JSON.stringify", () => {
			const zugferdErrorOuter = new ZugferdError({
				code: "OUTER",
				reason: "Outer error",
			});

			const zugferdErrorInner = new ZugferdError({
				code: "INNER",
				reason: "Inner error",
				cause: zugferdErrorOuter,
			});

			// Create a cycle: outer ZugferdError -> inner ZugferdError -> outer ZugferdError
			zugferdErrorOuter.cause = zugferdErrorInner;

			expect(() => JSON.stringify(zugferdErrorOuter)).not.toThrow();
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
});
