// Mermaidの図のツールチップが使うselection.transition()を登録する。
// Mermaidはd3-transitionを直接importしておらず、バンドル時に省かれて
// 「transition is not a function」エラーになるため、ここで明示的に読み込む。
import "d3-transition";
