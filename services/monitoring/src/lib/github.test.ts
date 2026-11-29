import type { Octokit } from "octokit";
import { describe, expect, it, vi } from "vitest";
import { createIssue } from "./github";
import type { Update } from "./schema";

const update: Update = {
	isUpdate: true,
	confidence: 0.95,
	zugferdVersion: "3.0",
	facturXVersion: null,
	releaseDate: "2026-11-20",
	summary: {
		title: "ZUGFeRD 3.0 released",
		description: "The ZUGFeRD specification has a new release.",
	},
	changes: [],
	affectedProfiles: ["EN 16931"],
	references: [],
};

function makeOctokit(create: ReturnType<typeof vi.fn>): Octokit {
	return {
		rest: {
			search: {
				issuesAndPullRequests: vi.fn(async () => ({ data: { items: [] } })),
			},
			issues: { create },
		},
	} as unknown as Octokit;
}

describe("createIssue idempotency", () => {
	it("creates only one issue for two simultaneous deliveries with the same key", async () => {
		const create = vi.fn(async () => ({ data: { number: 1 } }));
		const client = makeOctokit(create);
		const key = "<concurrent-1@example.com>";

		await Promise.all([
			createIssue(key, update, client),
			createIssue(key, update, client),
		]);

		expect(create).toHaveBeenCalledTimes(1);
	});

	it("releases the claim when creation fails so a retry can create the issue", async () => {
		const key = "<retry-1@example.com>";
		const create = vi
			.fn()
			.mockRejectedValueOnce(new Error("GitHub unavailable"))
			.mockResolvedValueOnce({ data: { number: 2 } });
		const client = makeOctokit(create);

		await expect(createIssue(key, update, client)).rejects.toThrow(
			"GitHub unavailable",
		);
		await createIssue(key, update, client);

		expect(create).toHaveBeenCalledTimes(2);
	});

	it("creates issues for different keys", async () => {
		const create = vi.fn(async () => ({ data: { number: 3 } }));
		const client = makeOctokit(create);

		await Promise.all([
			createIssue("<independent-a@example.com>", update, client),
			createIssue("<independent-b@example.com>", update, client),
		]);

		expect(create).toHaveBeenCalledTimes(2);
	});
});
