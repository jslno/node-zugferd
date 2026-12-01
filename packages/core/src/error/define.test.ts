import { describe, expect, it } from "vitest";
import { defineErrorCodes } from "./define";
import { isZugferdError } from "./error";

describe("defineErrorCodes", () => {
	it("creates callable error handles", () => {
		const errors = defineErrorCodes({
			NO_DATA: {
				reason: "No data",
			},
		});

		const error = errors.NO_DATA();

		expect(isZugferdError(error)).toBe(true);
		expect(error.code).toBe("NO_DATA");
		expect(error.reason).toBe("No data");
		expect(errors.NO_DATA.code).toBe("NO_DATA");
	});

	it("supports defineErrorCode with typed data and dynamic fields", () => {
		const errors = defineErrorCodes(({ errorCode }) => ({
			VALIDATION_ERROR: errorCode({
				reason: (data: { validator: string; count: number }) =>
					`${data.validator} failed with ${data.count} issue(s)`,
				fix: (data: { validator: string; count: number }) =>
					`Fix ${data.validator} issues`,
				docs: "validation",
				$InferData: {} as {
					validator: string;
					count: number;
				},
			}),
		}));

		const error = errors.VALIDATION_ERROR({
			data: {
				validator: "xsd",
				count: 2,
			},
			sources: ["invoice.xml"],
		});

		expect(error.reason).toBe("xsd failed with 2 issue(s)");
		expect(error.fix).toBe("Fix xsd issues");
		expect(error.docs).toBe("validation");
		expect(error.data).toEqual({ validator: "xsd", count: 2 });
		expect(error.sources).toEqual(["invoice.xml"]);
	});

	it("provides an empty object to dynamic fields for optional data", () => {
		const errors = defineErrorCodes(({ errorCode }) => ({
			OPTIONAL_DATA: errorCode({
				reason: (data: { detail?: string }) => data.detail ?? "Failed",
				fix: (data: { detail?: string }) =>
					data.detail ? `Fix ${data.detail}` : "Fix the issue",
				$InferData: {} as { detail?: string },
			}),
		}));

		const error = errors.OPTIONAL_DATA();

		expect(error.reason).toBe("Failed");
		expect(error.fix).toBe("Fix the issue");
		expect(error.data).toBeUndefined();
	});

	it("resolves docs against docsBaseUrl", () => {
		const errors = defineErrorCodes(
			{
				WITH_DOCS: {
					reason: "With docs",
					docs: "with-docs",
				},
				WITHOUT_DOCS: {
					reason: "No docs",
				},
			},
			{
				docsBaseUrl: "https://node-zugferd.com/errors/",
			},
		);

		expect(errors.WITH_DOCS().docs).toBe(
			"https://node-zugferd.com/errors/with-docs",
		);
		expect(errors.WITHOUT_DOCS().docs).toBeUndefined();
	});

	it("supports docsBaseUrl function", () => {
		const errors = defineErrorCodes(
			{
				WITH_DOCS: {
					reason: "With docs",
					docs: "/with-docs",
				},
			},
			{
				docsBaseUrl: () => "https://node-zugferd.com/errors",
			},
		);

		expect(errors.WITH_DOCS().docs).toBe(
			"https://node-zugferd.com/errors/with-docs",
		);
	});

	it("exposes catalog and handle guards", () => {
		const errors = defineErrorCodes({
			A: { reason: "A" },
			B: { reason: "B" },
		});
		const other = defineErrorCodes({
			C: { reason: "C" },
		});

		const a = errors.A();
		const c = other.C();

		expect(errors.is(a)).toBe(true);
		expect(errors.A.is(a)).toBe(true);
		expect(errors.B.is(a)).toBe(false);
		expect(errors.is(c)).toBe(false);
	});
});
