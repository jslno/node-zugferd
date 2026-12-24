import { createMDX } from "fumadocs-mdx/next";

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
	reactStrictMode: true,
	agentRules: false,
	experimental: {
		agentUpgrade: false,
	},
	serverExternalPackages: ["@takumi-rs/core", "typescript"],
	typescript: {
		ignoreBuildErrors: true,
	},
	images: {
		remotePatterns: [
			{
				protocol: "https",
				hostname: "avatars.githubusercontent.com",
				pathname: "/**",
			},
			{
				protocol: "https",
				hostname: "github.com",
				pathname: "/**",
			},
		],
	},
	rewrites: async () => [
		{
			source: "/docs/:path*.md",
			destination: "/llms.mdx/docs/:path*/content.md",
		},
		{
			source: "/api-reference/:path*.md",
			destination: "/llms.mdx/api-reference/:path*/content.md",
		},
		{
			source: "/examples/:path*.md",
			destination: "/llms.mdx/examples/:path*/content.md",
		},
	],
	redirects: async () => [
		{
			source: "/docs",
			destination: "/docs/introduction",
			permanent: true,
		},
	],
};

export default withMDX(config);
