// ── テンプレートへ渡すもの ──────────────────────────────────────
return {
  // 表示用
  thumbSrc, thumbSrcLarge, typeLabel, formatDuration,
  // <media-provider> とのつなぎ・舞台
  bindProvider, mountRoot, mountStage, provTotal,
  // 位置と描画
  target, cfSlots, stageVars, centerItem, dragging, onLargeLoad, absentLabel,
  // 操作
  onKey, onWheel, onPointerDown, onPointerMove, onPointerUp,
  onItemClick, onItemDblClick, onItemContextMenu, onScrub, moveBy, movePage,
  // 情報の浮き出し（T270）
  infoBoard, centerStill, infoItem, onItemEnter, onItemLeave, onBoardEnter, onBoardLeave, onBoardRating, onInfoFrameClick, onInfoFrameDblClick, sheetPreview, sheetFrameStyle,
  infoModal, openInfoModal, closeInfoModal, onModalRating, infoModalSections,
  // Skin 独自のプレーヤー（T164）
  player, closePlayer, playerStep, openPlayerInViewer, turnPage,
  mountPlayerVideo, mountPlayerPanel, onVideoEvent, togglePlay, onSeekInput, onVolumeInput, toggleMute,
  onPlayerWheel, toggleFullscreen, formatClock, onPlayerMouseMove, onPlayerMouseLeave, onVideoClick, onPlayerDblClick, onPageInput, onPageChange, toggleSpread, pageLabel, readingRtl,
  // 詳細・音量の表示（T270）
  toggleDetail, onDetailRating, formatBytes,
}
