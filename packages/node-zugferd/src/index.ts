import type {
	Prettify,
	UnionToIntersection,
	ZugferdContext,
	ZugferdOptions,
	ZugferdPlugin,
	ZugferdPluginRegistry,
	ZugferdProfile,
} from "@node-zugferd/core";
import type {
	AnyErrorCatalog,
	MergedErrorCatalogs,
} from "@node-zugferd/core/error";
import { BASE_ERROR_CODES, mergeErrorCodes } from "@node-zugferd/core/error";
import { createContext } from "./context";
import type {
	CreatePlugin,
	CreatePluginActions,
} from "./internal-plugins/create";
import { deepmerge } from "./utils";
import "./internal-plugins/create";

type InferPlugins<Opts extends ZugferdOptions> =
	| CreatePlugin<Opts>
	| (Opts["plugins"] extends Array<infer P> ? P : never);

type InstanceActions<Plugin> = Plugin extends { actions?: infer Actions }
	? Actions extends (...args: any[]) => infer Result
		? Result
		: never
	: never;

type PluginOptionsOf<Plugin> = Plugin extends { options: infer Options }
	? Options
	: unknown;

/**
 * `parser()` is called with no profiles of its own. Its registry creator is
 * instantiated with the host options, so `parse` sees those profile schemas.
 */
type RegistryActions<Opts extends ZugferdOptions, Plugin> = Plugin extends {
	id: infer Id extends string;
}
	? Id extends keyof ZugferdPluginRegistry<Opts, PluginOptionsOf<Plugin>>
		? ZugferdPluginRegistry<Opts, PluginOptionsOf<Plugin>>[Id] extends {
				creator: infer Creator;
			}
			? Creator extends (...args: any[]) => infer Created
				? InstanceActions<Created>
				: InstanceActions<Plugin>
			: InstanceActions<Plugin>
		: InstanceActions<Plugin>
	: InstanceActions<Plugin>;

type UserPluginActions<Opts extends ZugferdOptions> =
	Opts["plugins"] extends Array<infer Plugin>
		? Plugin extends ZugferdPlugin
			? RegistryActions<Opts, Plugin>
			: never
		: never;

type InferPluginActions<Opts extends ZugferdOptions> = Prettify<
	UnionToIntersection<CreatePluginActions<Opts> | UserPluginActions<Opts>>
>;

const spanActions = <Opts extends ZugferdOptions>(
	ctx: ZugferdContext<Opts>,
	plugin: ZugferdPlugin,
	actions: Record<string, unknown>,
) => {
	const wrap = (value: object, path: string[] = []): object => {
		if (typeof value === "function") {
			return (...args: any[]) => {
				const name = path.join(".");
				return ctx.withSpan(
					name,
					{
						"node-zugferd.type": "action",
						"node-zugferd.context": `plugin:${plugin.id}`,
					},
					() => (value as Function)(...args),
				);
			};
		}

		if (Array.isArray(value)) {
			return value.map((v, i) => wrap(v, [...path, `${i}`]));
		}

		if (value && typeof value === "object") {
			const result: any = {};
			for (const key in value) {
				result[key] = wrap((value as any)[key], [...path, key]);
			}
			return result;
		}

		return value;
	};

	return wrap(actions);
};

const getActions = <Opts extends ZugferdOptions>(
	ctx: ZugferdContext<Opts>,
): InferPluginActions<Opts> => {
	return (ctx.options.plugins ?? []).reduce((acc, plugin) => {
		const actions = plugin.actions?.(ctx);
		if (actions) {
			return deepmerge(acc, spanActions(ctx, plugin, actions));
		}
		return acc;
	}, {}) as InferPluginActions<Opts>;
};

const runPluginInit = <Opts extends ZugferdOptions>(
	ctx: ZugferdContext<Opts>,
) => {
	let context: ZugferdContext = { ...ctx };
	if (ctx.options.plugins?.length) {
		for (const plugin of ctx.options.plugins) {
			if (typeof plugin.init === "function") {
				const res: Record<string, unknown> | void = plugin.init(context);
				if (!res) continue;
				context = deepmerge(context, res);
			}
		}
	}
	return context as ZugferdContext<Opts>;
};

type IsAny<T> = 0 extends 1 & T ? true : false;
type ExtractPluginField<T, Field extends string> =
	IsAny<T> extends true
		? {}
		: T extends { [K in Field]?: Record<string, unknown> }
			? T[Field] extends Record<string, unknown>
				? T[Field]
				: {}
			: {};

type DefaultErrorCodes = readonly [typeof BASE_ERROR_CODES];
type ErrorCatalogTuple = readonly AnyErrorCatalog[];

type PluginErrorCatalogsFromPlugins<Plugins extends readonly unknown[]> = {
	[I in keyof Plugins]: Plugins[I] extends { $ERROR_CODES: infer Codes }
		? Codes extends AnyErrorCatalog
			? Codes
			: never
		: never;
};

type PluginErrorCatalogs<Opts extends ZugferdOptions> =
	Opts["plugins"] extends readonly unknown[]
		? PluginErrorCatalogsFromPlugins<Opts["plugins"]>
		: [];

type NonNever<T> = [T] extends [never] ? never : T;

type MergeErrorCatalogTuple<
	T extends readonly unknown[],
	Acc extends ErrorCatalogTuple = DefaultErrorCodes,
> = T extends readonly []
	? Acc
	: T extends readonly [infer Head, ...infer Rest]
		? MergeErrorCatalogTuple<
				Rest,
				[NonNever<Head>] extends [never]
					? Acc
					: Head extends AnyErrorCatalog
						? readonly [...Acc, Head]
						: Acc
			>
		: T extends readonly (infer Element)[]
			? [Element] extends [never]
				? Acc
				: MergeErrorCatalogTuple<readonly [Element], Acc>
			: Acc;

type InferErrorCodes<Opts extends ZugferdOptions> =
	MergeErrorCatalogTuple<PluginErrorCatalogs<Opts>> extends readonly [
		infer First extends AnyErrorCatalog,
		...infer Rest extends readonly AnyErrorCatalog[],
	]
		? MergedErrorCatalogs<readonly [First, ...Rest]>
		: typeof BASE_ERROR_CODES;

export type Zugferd<Opts extends ZugferdOptions> = InferPluginActions<Opts> & {
	$context: ZugferdContext<Opts>;
	$ERROR_CODES: InferErrorCodes<Opts>;
};

export type ZugferdWithInfer<Opts extends ZugferdOptions> = Zugferd<Opts> & {
	$Infer: Prettify<
		UnionToIntersection<ExtractPluginField<InferPlugins<Opts>, "$Infer">>
	>;
};

const getErrorCodes = <Opts extends ZugferdOptions>(
	options: Opts,
): InferErrorCodes<Opts> => {
	const catalogs = (options.plugins ?? [])
		.map((plugin) => plugin.$ERROR_CODES)
		.filter(
			(catalog): catalog is AnyErrorCatalog =>
				!!catalog && typeof catalog === "object",
		);

	return mergeErrorCodes(
		BASE_ERROR_CODES,
		...catalogs,
	) as unknown as InferErrorCodes<Opts>;
};

export const zugferd = <
	const Profiles extends ZugferdProfile[],
	const Opts extends ZugferdOptions<Profiles>,
>(
	options: Opts & { profiles: Profiles },
): ZugferdWithInfer<Opts> => {
	const ctx = runPluginInit(createContext(options));
	const result = {
		...getActions(ctx),
		$context: ctx,
		$ERROR_CODES: getErrorCodes(options),
	} satisfies Zugferd<Opts>;

	return result as ZugferdWithInfer<Opts>;
};

export type * from "@node-zugferd/core/types";
export type * from "@node-zugferd/data-types";
export { zugferd as createZugferd };
