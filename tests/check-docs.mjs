#!/usr/bin/env node
// Checks that every docs page the skill names is still in the docs site's index.
//
// Usage: node tests/check-docs.mjs

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const DOCS = "https://docs.e2enetworks.com";
const SKILL = fileURLToPath(
  new URL("../plugins/e2e/skills/use-e2e-cloud/", import.meta.url),
);

// Finds full addresses, and page names in backticks such as `/tir/tir-vm`.
export function findDocsPages(markdown) {
  const addresses = markdown.matchAll(
    /https:\/\/docs\.e2enetworks\.com(\/(?:tir|myaccount)\/[\w/-]+)\.md/g,
  );
  const names = markdown.matchAll(/`(\/(?:tir|myaccount)\/[\w-]+)`/g);
  return [...new Set([...addresses, ...names].map(([, page]) => page))];
}

async function main() {
  const response = await fetch(`${DOCS}/llms.txt`);
  if (!response.ok)
    throw new Error(`The docs index answered ${response.status}.`);
  const index = await response.text();

  const files = [
    "SKILL.md",
    ...readdirSync(join(SKILL, "references")).map((name) =>
      join("references", name),
    ),
  ];
  let count = 0;
  let failures = 0;
  for (const file of files) {
    for (const page of findDocsPages(readFileSync(join(SKILL, file), "utf8"))) {
      count += 1;
      if (index.includes(`(${DOCS}${page}.md)`)) continue;
      failures += 1;
      console.error(`${file}: the docs have no page ${page}`);
    }
  }
  console.log(`${count} docs pages checked. Problems: ${failures}.`);
  if (failures > 0 || count === 0) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
