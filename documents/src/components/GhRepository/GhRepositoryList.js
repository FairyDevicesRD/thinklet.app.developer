import styles from "./styles.module.css";

const GhRepositoryList = ({ item }) => {
  // プレビュー画像のフォールバックURLはGitHub専用
  const isGitHub = (item.repos || "github.com") === "github.com";
  const displayName = item.name || item.full_name.split("/")[1];
  // カードのアイコン: プロジェクトのアバターがあればそれを、なければユーザーアイコンを使う
  const cardIcon = item.ogImage
    ? { src: item.ogImage, alt: `Avatar of ${displayName}` }
    : item.owner?.avatar_url
      ? { src: item.owner.avatar_url, alt: `Avatar of ${item.owner.login}` }
      : null;
  return (
    <tr key={item.id || item.node_id || item.full_name}>
      <td>{item.description}</td>
      <td>
        <a href={item.html_url} target="_blank" rel="noopener noreferrer">
          {item.full_name}
        </a>
      </td>
      <td>{new Date(item.pushed_at).toLocaleDateString()}</td>
      <td>{convertLicense(item)}</td>
      <td>
        <a href={item.html_url} target="_blank" rel="noopener noreferrer">
          {isGitHub ? (
            <img
              src={
                item.ogImage ||
                `https://raw.githubusercontent.com/${item.full_name}/${item.defaultBranch}/.github/social-preview.png`
              }
              alt={`Preview of ${displayName}`}
              className={styles.previewImage}
              loading="lazy"
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = `https://opengraph.githubassets.com/1/${item.full_name}`;
              }}
            />
          ) : (
            // GitLabではリポジトリーごとのOG画像がないため、同じ大きさのカードを表示する
            <span className={styles.previewCard}>
              <span className={styles.previewCardText}>
                <span className={styles.previewCardName}>{displayName}</span>
                <span className={styles.previewCardHost}>{item.repos}</span>
              </span>
              {cardIcon && (
                <img
                  src={cardIcon.src}
                  alt={cardIcon.alt}
                  className={styles.previewCardAvatar}
                  loading="lazy"
                  onError={(e) => {
                    e.target.style.display = "none";
                  }}
                />
              )}
            </span>
          )}
        </a>
      </td>
    </tr>
  );
};

export default GhRepositoryList;

function convertLicense(item) {
  if (item.license?.name == null || item.license?.url == null) {
    return (
      <a href={item.html_url} target="_blank" rel="noopener noreferrer">
        See Repository
      </a>
    );
  } else {
    return item.license.name;
  }
}
