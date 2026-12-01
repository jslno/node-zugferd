import { defineErrorCodes } from "@node-zugferd/core/error";
import { describe, expect, test } from "vitest";
import { zugferd } from "./index";

describe("zugferd $ERROR_CODES", () => {
	test("exposes base error codes", () => {
		const z = zugferd({ profiles: [] });

		const error = z.$ERROR_CODES.VALIDATION_ERROR({
			data: { message: "invalid invoice" },
		});

		expect(error.code).toBe("VALIDATION_ERROR");
		expect(z.$ERROR_CODES.is(error)).toBe(true);
	});

	test("merges plugin error codes", () => {
		const pluginCodes = defineErrorCodes({
			PLUGIN_E001: {
				reason: "plugin error",
			},
		});

		const z = zugferd({
			profiles: [],
			plugins: [{ id: "test-plugin", $ERROR_CODES: pluginCodes }],
		});

		const error = z.$ERROR_CODES.PLUGIN_E001();

		expect(error.code).toBe("PLUGIN_E001");
		expect(z.$ERROR_CODES.is(error)).toBe(true);
		expect(pluginCodes.is(error)).toBe(true);
	});
});
