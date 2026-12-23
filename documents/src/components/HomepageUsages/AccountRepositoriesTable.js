import GhRepositoryList from "../GhRepository/GhRepositoryList";

const DEFAULT_REPOS = "github.com";

// アカウント定義（name と repos の組）の中での並び順を返す
const findAccountIndex = (accounts, repo) =>
  accounts.findIndex(
    (account) =>
      account.name === repo.owner.login &&
      (account.repos || DEFAULT_REPOS) === (repo.repos || DEFAULT_REPOS)
  );

const AccountRepositoriesTable = ({ accounts, repoData }) => {
  // thinkletタグのあるリポジトリのみをフィルタリング
  const filteredRepos = repoData.filter((repo) =>
    repo.topics.includes("thinklet")
  );

  // 配列で与えられたアカウントの順序でソート、同じアカウント内ではLast Push降順でソート
  const sortedRepos = filteredRepos.sort((a, b) => {
    const aIndex = findAccountIndex(accounts, a);
    const bIndex = findAccountIndex(accounts, b);
    const accountCompare = aIndex - bIndex;
    if (accountCompare !== 0) return accountCompare;
    // Last Push降順（新しい順）でソート（表示されているpushed_atに合わせる）
    return (b.pushed_at ? new Date(b.pushed_at).getTime() : 0) - (a.pushed_at ? new Date(a.pushed_at).getTime() : 0);
  });

  return (
    <table>
      <thead>
        <tr>
          <th>ℹ️ Description</th>
          <th>🔗 URL</th>
          <th>📅 Last Updated</th>
          <th>⚖️ LICENSE</th>
          <th>🖼️ Preview</th>
        </tr>
      </thead>
      <tbody>
        {sortedRepos.map((repo) => (
          <GhRepositoryList key={repo.id} item={repo} />
        ))}
      </tbody>
    </table>
  );
};

export default AccountRepositoriesTable;
