import { describe, expect, it } from "vitest";
import { defineErrorCodes } from "./define";
import { mergeErrorCodes } from "./merge";

describe("mergeErrorCodes", () => {
	it("merges catalogs and preserves handles", () => {
		const core = defineErrorCodes({
			CORE_E001: { reason: "core" },
		});
		const parser = defineErrorCodes({
			PARSE_E001: { reason: "parse" },
		});

		const errors = mergeErrorCodes(core, parser);

		expect(errors.CORE_E001().code).toBe("CORE_E001");
		expect(errors.PARSE_E001().code).toBe("PARSE_E001");
	});

	it("matches errors from any merged catalog", () => {
		const core = defineErrorCodes({
			CORE_E001: { reason: "core" },
		});
		const parser = defineErrorCodes({
			PARSE_E001: { reason: "parse" },
		});
		const other = defineErrorCodes({
			OTHER_E001: { reason: "other" },
		});

		const errors = mergeErrorCodes(core, parser);
		const coreError = core.CORE_E001();
		const parseError = parser.PARSE_E001();
		const otherError = other.OTHER_E001();

		expect(errors.is(coreError)).toBe(true);
		expect(errors.is(parseError)).toBe(true);
		expect(errors.is(otherError)).toBe(false);
	});

	it("lets later catalogs override earlier handles", () => {
		const first = defineErrorCodes({
			DUPLICATE: { reason: "first" },
		});
		const second = defineErrorCodes({
			DUPLICATE: { reason: "second" },
		});

		const errors = mergeErrorCodes(first, second);

		expect(errors.DUPLICATE().reason).toBe("second");
	});
});
