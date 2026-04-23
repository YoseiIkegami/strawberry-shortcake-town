// ── scaleConstants.js ────────────────────────────────────────────────────
// 全ファイル共通のスケール基準。
// すべての生成コードでこの値を import して使うこと。

export const SCALE = {
  // 建物
  FLOOR_H:        0.65,   // 1フロアの高さ
  FLOOR_W_MIN:    0.80,   // 建物幅の最小値
  FLOOR_W_MAX:    1.30,   // 建物幅の最大値

  // キャラクター（建物の約40%の高さ）
  RESIDENT_BODY_H: 0.28,
  RESIDENT_HEAD_R: 0.09,
  RESIDENT_TOTAL:  0.42,  // 頭頂まで

  // イチゴ（建物の約20%のサイズ）
  BERRY_RADIUS:    0.18,  // 半径。FLOOR_Wより必ず小さく
  BERRY_SCALE_MIN: 0.85,  // ランダム最小
  BERRY_SCALE_MAX: 1.10,  // ランダム最大（≤1.2で建物を超えない）

  // 電柱・街灯
  POLE_H:          2.20,
  POLE_R:          0.035,
  LAMP_H:          1.40,

  // 道路・広場
  ROAD_W:          0.90,
  PLAZA_R:         2.20,

  // 看板
  SIGN_W:          0.65,
  SIGN_H:          0.22,

  // カメラ
  CAM_DEFAULT_POS: [7, 5.5, 7],
  CAM_TARGET:      [0, 1.2, 0],
  CAM_MIN_DIST:    3.5,
  CAM_MAX_DIST:    18,
};
