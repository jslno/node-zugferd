import type { ZugferdContext, ZugferdOptions } from "@node-zugferd/core";
import {
	BASE_ERROR_CODES,
	consoleReporter,
	ZugferdError,
} from "@node-zugferd/core/error";
import { createLogger } from "@node-zugferd/core/utils";
import { getInternalPlugins } from "./internal-plugins";

export function createContext<Opts extends ZugferdOptions>(
	opts: Opts,
): ZugferdContext<Opts> {
	const logger = createLogger(opts.logger);
	return {
		options: {
			...opts,
			diagnostics: {
				...(opts.diagnostics ?? {}),
				reporters: [
					...(opts.diagnostics?.defaultReporter?.enabled !== false
						? [
								consoleReporter({
									logger:
										opts.diagnostics?.defaultReporter?.logger ?? logger.error,
									formatter: opts.diagnostics?.defaultReporter?.formatter,
								}),
							]
						: []),
					...(opts.diagnostics?.reporters ?? []),
				],
			},
			plugins: [...getInternalPlugins(opts), ...(opts.plugins ?? [])],
		},
		logger,
		withSpan<T>(
			name: string,
			attr: Record<string, string | number | boolean>,
			fn: () => T | Promise<T>,
		): T | Promise<T> {
			const span =
				this.options.advanced?.instrumentation?.span ??
				(<T>(
					_name: string,
					_attr: Record<string, string | number | boolean>,
					fn: () => T | Promise<T>,
				): T | Promise<T> => fn());
			return span(name, attr, fn);
		},
		getProfile(id, cfg) {
			const profile = this.options.profiles.find((p) => p.id === id);
			if (cfg?.throw === true && !profile) {
				throw ZugferdError.from(
					this,
					BASE_ERROR_CODES.PROFILE_NOT_FOUND({
						data: { id },
					}),
				);
			}
			return (profile ?? null) as any;
		},
		hasProfile(id) {
			return this.options.profiles.some((p) => p.id === id) as any;
		},
		getPlugin(id, cfg) {
			const plugin = this.options.plugins?.find((p) => p.id === id);
			if (cfg?.throw === true && !plugin) {
				throw ZugferdError.from(
					this,
					BASE_ERROR_CODES.PLUGIN_NOT_FOUND({
						data: { id },
					}),
				);
			}
			return (plugin ?? null) as any;
		},
		hasPlugin(id) {
			return this.options.plugins?.some((p) => p.id === id) as any;
		},
	};
}
