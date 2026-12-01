import type {
	BaseIssue,
	BaseSchema,
	BaseSchemaAsync,
	Config,
} from "@node-zugferd/core/data-types";
import { BASE_ERROR_CODES, ZugferdError } from "@node-zugferd/core/error";
import type { DataTypeContext } from "../context";
import { withContext } from "../context";
import type { InferIssue, InferOutput } from "../types";
import { DEFAULT_CONFIG } from "../utils/config";

export function parse<
	const Schema extends BaseSchema<unknown, unknown, BaseIssue<unknown>>,
>(
	schema: Schema,
	input: unknown,
	config?:
		| (Config<InferIssue<Schema>> & {
				context?: Pick<DataTypeContext, "context"> | undefined;
		  })
		| undefined,
): InferOutput<Schema> {
	const dataset = schema["~run"](
		{ value: input },
		config ?? (DEFAULT_CONFIG as Config<InferIssue<Schema>>),
	);
	if (dataset.issues?.length) {
		const error = BASE_ERROR_CODES.INVALID_DATA_TYPE({
			data: {
				issues: dataset.issues,
			},
		});
		if (config?.context?.context)
			throw ZugferdError.from(config.context.context, error);
		throw error;
	}
	return dataset.value;
}

export async function parseAsync<
	const Schema extends
		| BaseSchema<unknown, unknown, BaseIssue<unknown>>
		| BaseSchemaAsync<unknown, unknown, BaseIssue<unknown>>,
>(
	schema: Schema,
	input: unknown,
	config?:
		| (Config<InferIssue<Schema>> & {
				context?: DataTypeContext | undefined;
		  })
		| undefined,
): Promise<InferOutput<Schema>> {
	let { context, ...cfg } = config ?? {};
	if (Object.keys(cfg).length === 0) {
		cfg = DEFAULT_CONFIG as Config<InferIssue<Schema>>;
	}

	const run = () => schema["~run"]({ value: input }, cfg);

	const dataset = await (!context ? run() : withContext(context, run));
	if (dataset.issues?.length) {
		const error = BASE_ERROR_CODES.INVALID_DATA_TYPE({
			data: {
				issues: dataset.issues,
			},
		});
		if (config?.context?.context)
			throw ZugferdError.from(config.context.context, error);
		throw error;
	}
	return dataset.value;
}
