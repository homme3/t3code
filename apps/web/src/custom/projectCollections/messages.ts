/* oxlint-disable t3code/no-untranslated-copy -- 本体の翻訳カタログに混ぜると更新のたびに衝突しやすいので、英語と日本語をここで持つ */
import { getLocale } from "gt-react";

const en = {
  addToGroup: "Move to group",
  newGroup: "New group…",
  removeFromGroup: "Remove from group",
  editGroup: "Rename or choose projects…",
  moveUp: "Move up",
  moveDown: "Move down",
  deleteGroup: "Delete group",
  confirmDelete: (name: string) =>
    `Delete the group "${name}"?\nIts projects and threads are kept.`,
  ungrouped: "Ungrouped",
  createTitle: "New group",
  editTitle: "Edit group",
  groupName: "Group name",
  projects: "Projects",
  inOtherGroup: (name: string) => `In ${name}`,
  cancel: "Cancel",
  create: "Create",
  save: "Save",
  attention: ", needs you",
  failed: ", failed",
  unread: ", done",
  working: ", working",
};

const ja: typeof en = {
  addToGroup: "グループに入れる",
  newGroup: "新しいグループ…",
  removeFromGroup: "グループから外す",
  editGroup: "名前とプロジェクトを変更…",
  moveUp: "上へ移動",
  moveDown: "下へ移動",
  deleteGroup: "グループを削除",
  confirmDelete: (name) =>
    `グループ「${name}」を削除しますか？\n中のプロジェクトとスレッドは消えません。`,
  ungrouped: "グループなし",
  createTitle: "新しいグループ",
  editTitle: "グループを編集",
  groupName: "グループ名",
  projects: "プロジェクト",
  inOtherGroup: (name) => `「${name}」に入っています`,
  cancel: "キャンセル",
  create: "作成",
  save: "保存",
  attention: "、対応待ち",
  failed: "、失敗",
  unread: "、完了",
  working: "、実行中",
};

export function collectionMessages(): typeof en {
  return getLocale().startsWith("ja") ? ja : en;
}
