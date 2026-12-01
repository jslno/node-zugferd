import type { Awaitable } from "../types";
import type { ZugferdError } from "./error";

export type ZugferdErrorReporter = (
	error: ZugferdError<any, any>,
) => Awaitable<void>;

export type ConsoleReporterOptions = {
	logger?: ((message: string, ...args: any[]) => void) | undefined;
	formatter?: (error: ZugferdError<any, any>) => string;
};

export function formatError(error: ZugferdError<any, any>): string {
	const lines = [`[${error.code}] ${error.reason}`];

	if (error.fix) {
		lines.push(`fix: ${error.fix}`);
	}
	if (error.sources?.length) {
		lines.push(`source(s): ${error.sources.join(", ")}`);
	}
	if (error.docs) {
		lines.push(`see: ${error.docs}`);
	}

	if (lines.length === 1) {
		return lines[0]!;
	}

	return [
		lines[0]!,
		...lines.slice(1).map((line, i, arr) => {
			const connector = i < arr.length - 1 ? "├ " : "└ ";
			return `${connector}${line}`;
		}),
	].join("\n");
}

export const consoleReporter = (
	options: ConsoleReporterOptions = {},
): ZugferdErrorReporter => {
	const format = options.formatter ?? formatError;
	const log = options.logger ?? console.error;
	return (error) => {
		const msg = format(error);
		if (error.cause === undefined) {
			log("%s", msg);
			return;
		}

		log("%s", msg, error.cause);
	};
};

export function reportZugferdError(
	error: ZugferdError<any, any>,
	reporters: readonly ZugferdErrorReporter[] | undefined,
): void {
	for (const reporter of reporters ?? []) {
		try {
			const result = reporter(error);
			if (result !== undefined) {
				void Promise.resolve(result).catch(() => {});
			}
		} catch {}
	}
}
