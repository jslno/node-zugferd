import { unstable_cache } from "next/cache";
import type { Octokit } from "octokit";
import { App } from "octokit";
import type {
	ActionResponse,
	BlockFeedback,
	PageFeedback,
} from "@/components/feedback/schema";
import { blockFeedback, pageFeedback } from "@/components/feedback/schema";
import { env } from "@/env";
import { gitConfig } from "./shared";

export const DocsCategory = "Docs Feedback";

export const getChangelog = unstable_cache(
	async () => {
		const octokit = await getOctokit();
		const { data: releases } = await octokit.rest.repos.listReleases({
			owner: gitConfig.user,
			repo: gitConfig.repo,
			per_page: 100,
		});

		return Promise.all(
			releases.map(async (release, index) => {
				const previousRelease = releases[index + 1];
				if (!previousRelease) return { ...release, commits: [] };

				const { data } = await octokit.rest.repos.compareCommits({
					owner: gitConfig.user,
					repo: gitConfig.repo,
					base: previousRelease.tag_name,
					head: release.tag_name,
				});

				return { ...release, commits: data.commits };
			}),
		);
	},
	["github-changelog"],
	{ revalidate: 3600, tags: ["changelog"] },
);

let instance: Octokit | undefined;

export async function getOctokit(): Promise<Octokit> {
	if (instance) return instance;

	// Normalize private key: env vars set in CI/CD platforms often contain
	// literal \n escape sequences instead of actual newlines.
	const privateKey = env.GITHUB_APP_PRIVATE_KEY?.replace(/\\n/g, "\n");
	const app = new App({
		appId: env.GITHUB_APP_ID,
		privateKey: privateKey,
	});

	const { data } = await app.octokit.request(
		"GET /repos/{owner}/{repo}/installation",
		{
			owner: gitConfig.user,
			repo: gitConfig.repo,
			headers: {
				"X-GitHub-Api-Version": "2022-11-28",
			},
		},
	);

	instance = await app.getInstallationOctokit(data.id);
	return instance;
}

interface RepositoryInfo {
	id: string;
	discussionCategories: {
		nodes: {
			id: string;
			name: string;
		}[];
	};
}

let cachedDestination: RepositoryInfo | undefined;
async function getFeedbackDestination() {
	if (cachedDestination) return cachedDestination;
	const octokit = await getOctokit();

	const { repository }: { repository: RepositoryInfo } = await octokit.graphql(`
    query {
        repository(owner: "${gitConfig.user}", name: "${gitConfig.repo}") {
            id
            discussionCategories(first: 25) {
                nodes { id name }
            }
        }
    }`);

	return (cachedDestination = repository);
}

export async function onPageFeedbackAction(
	feedback: PageFeedback,
): Promise<ActionResponse> {
	"use server";
	try {
		feedback = pageFeedback.parse(feedback);
		const url = new URL(feedback.url);
		return await createDiscussionThread(
			url.pathname,
			`[${feedback.opinion}] ${feedback.message}\n\n> Forwarded from user feedback.`,
		);
	} catch (error) {
		console.error("onPageFeedbackAction failed:", error);
		return { githubUrl: undefined };
	}
}

export async function onBlockFeedbackAction(
	feedback: BlockFeedback,
): Promise<ActionResponse> {
	"use server";
	try {
		feedback = blockFeedback.parse(feedback);
		const url = new URL(feedback.url);
		url.hash = feedback.blockId;
		return await createDiscussionThread(
			url.pathname,
			`> ${feedback.blockBody}\n\n${feedback.message}\n\n> [Forwarded from user feedback](${url.href}).`,
		);
	} catch (error) {
		console.error("onBlockFeedbackAction failed:", error);
		return { githubUrl: undefined };
	}
}

async function createDiscussionThread(pageId: string, body: string) {
	const octokit = await getOctokit();
	const destination = await getFeedbackDestination();
	const category = destination.discussionCategories.nodes.find(
		(category) => category.name === DocsCategory,
	);
	if (!category)
		throw new Error(
			`Please create a "${DocsCategory}" category in GitHub Discussion`,
		);

	const title = `Feedback for ${pageId}`;
	const queryResult: {
		search: {
			nodes: { id: string; title: string; url: string }[];
		};
	} = await octokit.graphql(`
            query {
              search(type: DISCUSSION, query: ${JSON.stringify(
								`"${title}" in:title repo:${gitConfig.user}/${gitConfig.repo} author:@me`,
							)} first: 10) {
                nodes {
                  ... on Discussion { id, title, url }
                }
              }
            }`);
	const discussion = queryResult.search.nodes.find(
		(item) => item.title === title,
	);
	if (discussion) {
		const result: {
			addDiscussionComment: {
				comment: { id: string; url: string };
			};
		} = await octokit.graphql(`
              mutation {
                addDiscussionComment(input: { body: ${JSON.stringify(body)}, discussionId: "${discussion.id}" }) {
                  comment { id, url }
                }
              }`);
		return {
			githubUrl: result.addDiscussionComment.comment.url,
		};
	} else {
		const result: {
			createDiscussion: {
				discussion: { id: string; url: string };
			};
		} = await octokit.graphql(`
              mutation {
                createDiscussion(input: { repositoryId: "${destination.id}", categoryId: "${category.id}", body: ${JSON.stringify(body)}, title: ${JSON.stringify(title)} }) {
                  discussion { id, url }
                }
              }`);
		return {
			githubUrl: result.createDiscussion.discussion.url,
		};
	}
}
