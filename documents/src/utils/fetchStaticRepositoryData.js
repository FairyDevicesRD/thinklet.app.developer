const axios = require("axios");
const cheerio = require("cheerio");
const fs = require("fs");
const path = require("path");
const { accounts } = require("../constants/accounts");

const DEFAULT_REPOS = "github.com";

const CACHE_FILE = path.join(__dirname, "githubRepoCache.json");

function loadCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const cacheData = fs.readFileSync(CACHE_FILE, "utf-8");
      return JSON.parse(cacheData);
    }
  } catch (error) {
    console.warn("キャッシュの読み込みに失敗しました:", error.message);
  }
  return {};
}

function saveCache(cache) {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
    console.log(`キャッシュを保存しました: ${CACHE_FILE}`);
  } catch (error) {
    console.error("キャッシュの保存に失敗しました:", error.message);
  }
}

async function fetchGitHubRepositories(accountName) {
  const { data: accountInfo } = await axios.get(
    `https://api.github.com/users/${accountName}`
  );
  const reposUrl =
    accountInfo.type === "Organization"
      ? `https://api.github.com/orgs/${accountName}/repos?per_page=100`
      : `https://api.github.com/users/${accountName}/repos?per_page=100`;

  const response = await axios.get(reposUrl);

  return response.data
    .filter((repo) => repo.topics && repo.topics.includes("thinklet"))
    .map((repo) => ({ ...repo, repos: "github.com" }));
}

// 一覧APIにはライセンス情報が含まれないため、プロジェクトごとに取得する
async function fetchGitLabLicense(projectId) {
  try {
    const { data: project } = await axios.get(
      `https://gitlab.com/api/v4/projects/${projectId}`,
      { params: { license: true } }
    );
    const url = project.license?.html_url || project.license_url;
    if (!project.license?.name || !url) {
      return null;
    }
    return { key: project.license.key, name: project.license.name, url };
  } catch (error) {
    console.error(
      `Failed to fetch license for GitLab project ${projectId}:`,
      error.message
    );
    return null;
  }
}

// GitLabのプロジェクトを、表示側が参照するGitHubのリポジトリーと同じ形に揃える
async function fetchGitLabRepositories(accountName) {
  const response = await axios.get(
    `https://gitlab.com/api/v4/users/${encodeURIComponent(accountName)}/projects`,
    { params: { visibility: "public", topic: "thinklet", per_page: 100 } }
  );

  const projects = response.data.filter(
    (project) => project.topics && project.topics.includes("thinklet")
  );

  const repositories = [];
  for (const project of projects) {
    repositories.push({
      id: `gitlab.com:${project.id}`,
      name: project.path,
      full_name: project.path_with_namespace,
      html_url: project.web_url,
      description: project.description,
      topics: project.topics,
      pushed_at: project.last_activity_at,
      updated_at: project.last_activity_at,
      owner: {
        login: accountName,
        // namespaceのavatar_urlはホスト名なしの相対パスで返ることがある
        avatar_url: project.namespace?.avatar_url
          ? new URL(project.namespace.avatar_url, "https://gitlab.com").href
          : null,
      },
      license: await fetchGitLabLicense(project.id),
      ogImage: project.avatar_url || null,
      repos: "gitlab.com",
    });
  }
  return repositories;
}

async function fetchRepositoriesFromAccount(account) {
  const repos = account.repos || DEFAULT_REPOS;
  try {
    switch (repos) {
      case "github.com":
        return await fetchGitHubRepositories(account.name);
      case "gitlab.com":
        return await fetchGitLabRepositories(account.name);
      default:
        console.error(
          `未対応のreposが指定されました: ${repos} (${account.name})`
        );
        return [];
    }
  } catch (error) {
    console.error(
      `Failed to fetch repositories for ${account.name} (${repos}):`,
      error.message
    );
    return [];
  }
}

async function fetchOgImageForRepo(repoFullName) {
  try {
    const response = await axios.get(`https://github.com/${repoFullName}`);
    const $ = cheerio.load(response.data);
    return $('meta[property="og:image"]').attr("content");
  } catch (error) {
    console.error(
      `Failed to fetch OG image for ${repoFullName}:`,
      error.message
    );
    return null;
  }
}


async function fetchStaticRepositoryData(accounts) {
  const selfAccounts = accounts.filter((account) => account.kind === "self");
  const otherAccounts = accounts.filter((account) => account.kind === "other");
  const describe = (list) =>
    list.map((account) => `${account.repos || DEFAULT_REPOS}/${account.name}`);

  if (selfAccounts.length === 0) {
    console.warn("警告: kindがselfのアカウントがありません。自社アカウントのリポジトリは取得されません。");
  }
  if (otherAccounts.length === 0) {
    console.warn("警告: kindがotherのアカウントがありません。他社/個人アカウントのリポジトリは取得されません。");
  }

  console.log("Fetching repositories for self accounts:", describe(selfAccounts));
  console.log("Fetching repositories for other accounts:", describe(otherAccounts));

  const cache = loadCache();
  let selfRepos = [];
  let otherRepos = [];

  async function processRepo(repo) {
    // OG画像の取得はGitHub専用。GitLabは一覧APIの値をそのまま使う
    if (repo.repos !== "github.com") {
      return repo;
    }

    const cacheKey = repo.full_name;
    const cachedData = cache[cacheKey];

    if (cachedData && cachedData.updated_at === repo.updated_at) {
      console.log(`キャッシュを使用: ${repo.full_name}`);
      return { ...repo, ogImage: cachedData.ogImage };
    }

    console.log(`OG画像を取得中: ${repo.full_name}`);
    const ogImage = await fetchOgImageForRepo(repo.full_name);

    cache[cacheKey] = {
      updated_at: repo.updated_at,
      ogImage: ogImage,
    };

    await new Promise((resolve) => setTimeout(resolve, 1000));
    return { ...repo, ogImage: ogImage };
  }

  async function processAccountList(accountsList, targetArray) {
    for (const account of accountsList) {
      const repos = await fetchRepositoriesFromAccount(account);
      for (const repo of repos) {
        const processedRepo = await processRepo(repo);
        targetArray.push(processedRepo);
      }
    }
  }

  await processAccountList(selfAccounts, selfRepos);
  await processAccountList(otherAccounts, otherRepos);

  saveCache(cache);
  
  const dataDir = path.join(__dirname, "../utils");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  // ファイル出力
  if (selfRepos.length > 0) {
    const outputPath = path.join(dataDir, "staticRepoData.json");
    fs.writeFileSync(outputPath, JSON.stringify(selfRepos, null, 2));
    console.log(`repository data saved to ${outputPath}`);
  }

  if (otherRepos.length > 0) {
    const outputPath = path.join(dataDir, "staticOtherRepoData.json");
    fs.writeFileSync(outputPath, JSON.stringify(otherRepos, null, 2));
    console.log(`repository data saved to ${outputPath}`);
  }
}

fetchStaticRepositoryData(accounts).catch((error) => {
  console.error("Error in staticRepoData:", error);
  process.exit(1);
});
