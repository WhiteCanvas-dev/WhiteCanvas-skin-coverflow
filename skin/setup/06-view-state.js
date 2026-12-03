// ── 真ん中のアイテムをタブに預ける・戻す（T335。T329 の api.tab） ──────────
// 真ん中にどのアイテムがいたかは、このスキンの変数にしか無い。本体のタブに預けておくと、保存したビュー（Saved Views）で
// 開き直したとき・アプリを起動し直したときに返してもらい、同じアイテムを真ん中にして開ける。
// 検索・並び・絞り込みは本体のタブが覚えているので、ここでは預けない。
//
// 預ける値: { v: 1, mediaId, index }
//   v は版の番号。読めない値・知らない版は捨てて、先頭から開く
//   戻すときは、まず預けた番号のアイテムを見て、同じものならそこへ。違えば（取り込み・削除で並びがずれた）読み込み済みの
//   中から同じ mediaId を探し、それでも無ければ（消した・絞り込みから外れた）先頭から
// 預けるのは真ん中が止まったとき（onSettled。動かしている間は預けない）

const _VIEW_STATE_VERSION = 1
// この口が無い本体（T329 より前）でも、スキンそのものは動かす（預けないだけ）
const _tabApi = api.tab && typeof api.tab.getViewState === 'function' ? api.tab : null
// 預けた番号のアイテムが読み込まれるのを待つ長さ。届かなければ先頭のまま
const _RESTORE_WAIT_MS = 5000

// 戻す途中の値。null = 戻し終えた（戻すものが無い・戻した・あきらめた）。undefined = まだ本体から返ってきていない
let _restoreCenter = undefined
let _restoreDeadline = 0
let _restoreRequested = false

if (_tabApi) {
  _tabApi.getViewState().then(function (saved) {
    const ok = saved && typeof saved === 'object' && saved.v === _VIEW_STATE_VERSION &&
      typeof saved.mediaId === 'string' && Number.isInteger(saved.index) && saved.index >= 0
    _restoreCenter = ok ? { mediaId: saved.mediaId, index: saved.index } : null
    _restoreDeadline = Date.now() + _RESTORE_WAIT_MS
    _tryRestoreCenter()
  }).catch(function () { _restoreCenter = null })
} else {
  _restoreCenter = null
}

function _finishRestore(index) {
  _restoreCenter = null
  // 利用者がすでに動かしていたら（先頭から離れていたら）、そちらを残す
  if (index > 0 && target.value === 0) jumpTo(index)
}

function _findLoaded(mediaId) {
  const arr = provItems.value || []
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] && arr[i].media_id === mediaId) return i
  }
  return -1
}

// <media-provider> から一覧が届くたびに呼ばれる（00-state.js の bindProvider）
function _tryRestoreCenter() {
  const want = _restoreCenter
  if (!want) return
  if (provTotal.value === 0) {
    // 一覧が空のまま待ち時間を過ぎたら（絞り込みで 0 件など）あきらめる
    if (Date.now() > _restoreDeadline) _restoreCenter = null
    return
  }
  if (want.index < provTotal.value) {
    const item = itemAt(want.index)
    if (item) {
      if (item.media_id === want.mediaId) { _finishRestore(want.index); return }
      _finishRestore(Math.max(0, _findLoaded(want.mediaId)))
      return
    }
    // まだ読み込んでいない所なら頼んで、届くのを待つ（届くと bindProvider からもう一度呼ばれる）
    if (!_restoreRequested && _requestItemRange) {
      _restoreRequested = true
      _requestItemRange(Math.max(0, want.index - 30), Math.min(provTotal.value - 1, want.index + 30))
    }
    if (Date.now() > _restoreDeadline) _finishRestore(Math.max(0, _findLoaded(want.mediaId)))
    return
  }
  // 件数が減って番号が範囲の外。読み込み済みの中から探す
  _finishRestore(Math.max(0, _findLoaded(want.mediaId)))
}

// 少し待ってまとめて預ける（預けるたびに本体はタブを保存する）
let _saveCenterTimer = null
function _saveCenter(index) {
  // 戻し終える前は預けない（一覧が届いた直後の先頭で、預けた値を上書きしてしまう）
  if (!_tabApi || _restoreCenter !== null) return
  const item = itemAt(index)
  if (!item) return
  if (_saveCenterTimer) clearTimeout(_saveCenterTimer)
  _saveCenterTimer = setTimeout(function () {
    _saveCenterTimer = null
    // 先頭なら預けた値を消す（何も預けないのと同じ）
    const value = index === 0 ? null : { v: _VIEW_STATE_VERSION, mediaId: item.media_id, index: index }
    _tabApi.setViewState(value).catch(function (e) { console.warn('[skin-coverflow] 画面の状態を預けられませんでした:', e) })
  }, 300)
}
