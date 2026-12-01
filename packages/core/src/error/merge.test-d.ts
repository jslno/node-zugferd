import { expectTypeOf, test } from "vitest";
import { defineErrorCodes } from "./define";
import type { ZugferdError } from "./error";
import { mergeErrorCodes } from "./merge";

test("mergeErrorCodes merges catalog types", () => {
	const core = defineErrorCodes((ctx) => ({
		CORE_E001: ctx.errorCode({
			reason: "core",
			$InferData: {} as { id: string },
		}),
	}));
	const parser = defineErrorCodes({
		PARSE_E001: {
			reason: "parse",
		},
	});

	const errors = mergeErrorCodes(core, parser);

	const coreError = errors.CORE_E001({ data: { id: "1" } });
	const parseError = errors.PARSE_E001();

	expectTypeOf(coreError).toEqualTypeOf<
		ZugferdError<"CORE_E001", { id: string }>
	>();
	expectTypeOf(parseError).toEqualTypeOf<
		ZugferdError<"PARSE_E001", undefined>
	>();
});

test("mergeErrorCodes is() narrows merged codes", () => {
	const core = defineErrorCodes({
		CORE_E001: { reason: "core" },
	});
	const parser = defineErrorCodes({
		PARSE_E001: { reason: "parse" },
	});

	const errors = mergeErrorCodes(core, parser);
	const value: unknown = null;

	if (errors.is(value)) {
		expectTypeOf(value.code).toEqualTypeOf<"CORE_E001" | "PARSE_E001">();
	}
});
