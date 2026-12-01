import { afterEach, describe, expect, it } from "vitest";
import { createImport } from "../commands/init/utils/imports";
import { PLUGINS } from "../commands/init/utils/plugins";
import { getInvoicerInstance } from "./invoicer";

const originalSchematronPlugin = PLUGINS.get("sch");

afterEach(() => {
	if (originalSchematronPlugin) {
		PLUGINS.set("sch", originalSchematronPlugin);
	}
});

describe("getInvoicerInstance", () => {
	it("skips an optional plugin when its package is missing", async () => {
		PLUGINS.set("sch", {
			...originalSchematronPlugin!,
			imports: [
				createImport({
					path: "@node-zugferd/cli-test-missing-optional-schematron",
					imports: [{ name: "sch" }],
				}),
			],
		});

		const invoicer = await getInvoicerInstance({
			profiles: ["minimum"],
			plugins: [
				{
					id: "sch",
					path: "@node-zugferd/validator-sch",
					optional: true,
				},
			],
		});

		expect(invoicer.$context.hasPlugin("sch")).toBe(false);
	});
});
