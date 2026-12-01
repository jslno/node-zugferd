import type { AnyErrorCatalog } from "./define";
import { isZugferdError } from "./error";

type GuardOf<Catalog> = Catalog extends {
	is(error: unknown): error is infer Error;
}
	? Error
	: never;

type CatalogKeys<Catalog> =
	Catalog extends Record<infer Key, unknown> ? Extract<Key, string> : never;

type CatalogHandles<Catalog> = {
	[Key in CatalogKeys<Catalog>]: Catalog extends Record<Key, infer Handle>
		? Handle
		: never;
};

type MergeCatalogTypes<
	Catalogs extends readonly AnyErrorCatalog[],
	Acc = {},
> = Catalogs extends readonly [
	infer Catalog extends AnyErrorCatalog,
	...infer Rest extends readonly AnyErrorCatalog[],
]
	? MergeCatalogTypes<
			Rest,
			Omit<Acc, CatalogKeys<Catalog> | "is"> & Omit<Catalog, "is">
		>
	: number extends Catalogs["length"]
		? Omit<Acc, CatalogKeys<Catalogs[number]> | "is"> &
				CatalogHandles<Catalogs[number]>
		: Acc;

export type MergedErrorCatalogs<Catalogs extends readonly AnyErrorCatalog[]> =
	MergeCatalogTypes<Catalogs> & {
		is(error: unknown): error is GuardOf<Catalogs[number]>;
	};

export function mergeErrorCodes<
	const Catalogs extends readonly AnyErrorCatalog[],
>(...catalogs: Catalogs): MergedErrorCatalogs<Catalogs> {
	const merged = Object.assign({}, ...catalogs) as Record<string, unknown>;

	Object.defineProperty(merged, "is", {
		value: (error: unknown) =>
			isZugferdError(error) && catalogs.some((catalog) => catalog.is(error)),
		enumerable: false,
	});

	return merged as MergedErrorCatalogs<Catalogs>;
}
