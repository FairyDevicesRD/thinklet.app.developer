// OSSリポジトリー一覧に表示する、信頼するアカウント（Organization/User）の定義ファイル
// - kind: "self"（自社組織） / "other"（パートナー組織・個人アカウント）
// - name: アカウント名
// - repos: リポジトリーのホスティング先。省略時は "github.com"。"gitlab.com" はユーザーアカウントのみ対応
const accounts = [
  {
    kind: "self",
    name: "FairyDevicesRD",
  },
  {
    kind: "other",
    name: "playbox-dev",
  },
  {
    kind: "other",
    name: "function-transportation",
  },
  {
    kind: "other",
    name: "tokoroten",
  },
  {
    kind: "other",
    name: "nogiro",
    repos: "gitlab.com",
  },
  {
    kind: "other",
    name: "yujif",
  },
];

module.exports = { accounts };
