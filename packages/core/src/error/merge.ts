import type { AnyErrorCatalog } from "./define";
import { isZugferdError } from "./error";

type GuardOf<Catalog> = Catalog extends {
	is(error: unknown): error is infer Error;
}
	? Error
	: never;

type UnionToIntersection<Union> = (
	Union extends unknown
		? (value: Union) => void
		: never
) extends (value: infer Intersection) => void
	? Intersection
	: never;

export type MergedErrorCatalogs<Catalogs extends readonly AnyErrorCatalog[]> =
	Omit<UnionToIntersection<Catalogs[number]>, "is"> & {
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
