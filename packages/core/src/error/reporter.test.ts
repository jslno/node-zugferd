import { describe, expect, it, vi } from "vitest";
import { ZugferdError } from "./error";
import { consoleReporter, reportZugferdError } from "./reporter";

describe("reportZugferdError", () => {
	it("passes the formatted error as the logger message", async () => {
		const error = new ZugferdError({
			code: "TEST_E001",
			reason: "Reported",
			fix: "Try again",
		});
		const logger = vi.fn();

		await consoleReporter({ logger })(error);

		expect(logger).toHaveBeenCalledWith(
			"[TEST_E001] Reported\n└ fix: Try again",
		);
	});

	it("passes the cause separately to the logger", async () => {
		const cause = new Error("Underlying failure");
		const error = new ZugferdError({
			code: "TEST_E002",
			reason: "Reported",
			cause,
		});
		const logger = vi.fn();

		await consoleReporter({ logger })(error);

		expect(logger).toHaveBeenCalledWith("[TEST_E002] Reported", cause);
	});

	it("continues after a synchronous reporter failure", () => {
		const error = new ZugferdError({
			code: "TEST_E001",
			reason: "Reported",
		});
		const throwingReporter = vi.fn(() => {
			throw new Error("Reporter failed");
		});
		const laterReporter = vi.fn();

		expect(() =>
			reportZugferdError(error, [throwingReporter, laterReporter]),
		).not.toThrow();
		expect(throwingReporter).toHaveBeenCalledWith(error);
		expect(laterReporter).toHaveBeenCalledWith(error);
	});

	it("contains asynchronous reporter failures", async () => {
		const error = new ZugferdError({
			code: "TEST_E002",
			reason: "Reported",
		});
		const rejectedReporter = vi.fn(async () => {
			throw new Error("Reporter failed");
		});

		expect(() => reportZugferdError(error, [rejectedReporter])).not.toThrow();
		await Promise.resolve();
		expect(rejectedReporter).toHaveBeenCalledWith(error);
	});
});
