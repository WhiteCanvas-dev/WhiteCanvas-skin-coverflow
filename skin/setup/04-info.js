// ── 情報の浮き出し（T270） ─────────────────────────────────────
// 中央のアイテムにマウスを乗せたまま 0.5 秒たつと、像の上に黒い半透明の情報の板が、像の下に動画のコンタクトシートの
// コマが、ふわっと浮き上がる（どちらも像には重ねない。ユーザーと決めた）。
// 情報の板: 種類・解像度・長さ・大きさ・評価（★。押して変えられる）・Web ブックマークのサイト・Extension の情報（ファイル名は下の情報の行に、
// パスなどすべての情報は板をクリックして開くモーダルに。05-info-modal.js）。
// コマを押すと専用ビューアーでその位置から再生する。左右のアイテムでは出さない（大きく傾いていて置きにくく、流している間に
// 何度も出てしまう）。流している間・ドラッグ中・専用ビューアーを開いている間は出さない。
// 板とコマは舞台（.cf-stage。overflow: hidden）の外側（.cf-root）に置き、中央の像の位置を測って上下に出す
// （舞台の中だと、像の上の余白が狭いと板が切れる）

const INFO_DELAY_MS = 500
// アイテムから板・コマへマウスを動かす間（隙間を通る間）に消さない猶予
const LEAVE_GRACE_MS = 250
// 像と情報の板・コマの間の隙間。板は少し離す（近いと像の一部に見える。ユーザーと決めた）
const BOARD_GAP_PX = 20
const SHEET_GAP_PX = 24

const infoBoard = reactive({
  visible: false,
  index: -1,
  mediaId: null,
  loading: false,
  site: null,
  ext: [],
  frames: [],
  fileSize: 0,
  rating: null,
  // 置き場所（.cf-root の中の px）。像の上端・下端・左右の真ん中から決める
  boardStyle: {},
  sheetStyle: {},
  // コンタクトシートに使える幅（px）。コマの幅の計算に使う
  sheetMaxW: 0,
})
// マウスが乗っているアイテムの番号（乗っていなければ -1）と、板・コマに乗っているか
const hoveredIndex = ref(-1)
// コンタクトシートのコマを押して流しているプレビュー（onInfoFrameClick）。流していなければ mediaId は null
const sheetPreview = reactive({ mediaId: null, startSec: 0 })
const boardHovered = ref(false)
let _infoTimer = null
let _leaveTimer = null
let _infoSeq = 0
// 一度読んだものは覚えておく（同じアイテムに乗せ直すたびに問い合わせない）
const _infoCache = new Map()

function onItemEnter(slot) {
  if (_leaveTimer) { clearTimeout(_leaveTimer); _leaveTimer = null }
  hoveredIndex.value = slot.index
}

function onItemLeave(slot) {
  if (_leaveTimer) clearTimeout(_leaveTimer)
  _leaveTimer = setTimeout(function () {
    _leaveTimer = null
    if (hoveredIndex.value === slot.index) hoveredIndex.value = -1
  }, LEAVE_GRACE_MS)
}

function onBoardEnter() {
  if (_leaveTimer) { clearTimeout(_leaveTimer); _leaveTimer = null }
  boardHovered.value = true
}

function onBoardLeave() {
  boardHovered.value = false
}

function hideInfoBoard() {
  if (_infoTimer) { clearTimeout(_infoTimer); _infoTimer = null }
  // コマから流していたプレビューも止める
  sheetPreview.mediaId = null
  _infoSeq++
  infoBoard.visible = false
  infoBoard.index = -1
  infoBoard.mediaId = null
  boardHovered.value = false
}

// 中央が止まっているか（ドラッグ中でなく、今の位置が止まる先に着いている）。settledIndex（右パネルへ渡す合図）は
// 一度動かして止まったときにしか入らないので使わない（使うと、開いた直後や動かさずに乗せたときに板が出なかった）
const centerStill = computed(function () {
  return !dragging.value && Math.abs(pos.value - target.value) < 0.01
})

// 止まった中央のアイテム（か、出ている板・コマ）に乗っているときだけ、0.5 秒待って出す。条件が崩れたらすぐ消す
watch(function () { return [hoveredIndex.value, boardHovered.value, target.value, centerStill.value, player.open, skinSettings.show_info_board, skinSettings.show_contact_sheet] }, function () {
  const at = target.value
  const over = hoveredIndex.value === at || (boardHovered.value && infoBoard.index === at)
  // 設定で両方とも切っていれば出さない（読み込みもしない）
  const enabled = skinSettings.show_info_board !== false || skinSettings.show_contact_sheet !== false
  if (!over || !centerStill.value || player.open || !enabled) { hideInfoBoard(); return }
  if (infoBoard.visible && infoBoard.index === at) return
  hideInfoBoard()
  _infoTimer = setTimeout(function () {
    _infoTimer = null
    if (target.value !== at || hoveredIndex.value !== at || !centerStill.value || player.open) return
    showInfoBoard(at)
  }, INFO_DELAY_MS)
})

// 専用ビューアーを開いたら「乗っている」を外す。閉じた直後に、マウスを動かしていないのに板がまた出ないように
// （板はマウスを中央のアイテムに入れ直したときに出す）
watch(function () { return player.open }, function (open) {
  if (open) { hoveredIndex.value = -1; boardHovered.value = false }
})

// 中央の像の位置から、板（像の上端のすぐ上）とコマ（像の下端のすぐ下）の置き場所を決める
function placeInfoBoard() {
  if (!_rootEl || !_stageEl) return false
  const pic = _stageEl.querySelector('.cf-item--center .cf-item__pic')
  if (!pic) return false
  const root = _rootEl.getBoundingClientRect()
  const r = pic.getBoundingClientRect()
  const centerX = r.left + r.width / 2 - root.left
  // 幅は像（サムネイル）の幅にそろえる。縦長の像で狭くなりすぎないよう、最低限の幅は取る
  const width = Math.max(320, r.width)
  // 板は像の上端に下端をそろえる。上は .cf-root の上端まで使える（ツールバーに重なってもよい。乗せている間だけ出る）
  infoBoard.boardStyle = {
    left: centerX + 'px',
    bottom: (root.bottom - r.top + BOARD_GAP_PX) + 'px',
    width: width + 'px',
    maxHeight: Math.max(80, r.top - root.top - BOARD_GAP_PX - 4) + 'px',
  }
  infoBoard.sheetStyle = {
    left: centerX + 'px',
    top: (r.bottom - root.top + SHEET_GAP_PX) + 'px',
    maxWidth: Math.max(240, root.width - 32) + 'px',
  }
  infoBoard.sheetMaxW = Math.max(240, root.width - 32)
  return true
}

function showInfoBoard(index) {
  const item = itemAt(index)
  if (!item) return
  if (!placeInfoBoard()) return
  const seq = ++_infoSeq
  infoBoard.index = index
  infoBoard.mediaId = item.media_id
  infoBoard.rating = item.rating ?? null
  infoBoard.visible = true
  const cached = _infoCache.get(item.media_id)
  if (cached) { applyInfo(cached); infoBoard.loading = false; return }
  infoBoard.loading = true
  applyInfo({ site: null, ext: [], frames: [], fileSize: item.file_size || 0, rating: item.rating ?? null })
  // どれかが読めなくても、読めた分は出す
  Promise.all([
    api.media.getMetadata(item.media_id).catch(function () { return null }),
    api.media.getExtInfo(item.media_id).catch(function () { return [] }),
    item.media_type === 'web_bookmark' ? api.webBookmark.getSiteBadge(item.media_id).catch(function () { return null }) : Promise.resolve(null),
    item.media_type === 'video' && !absentKind(item)
      ? api.media.getPreviewInfo(item.media_id).then(function (info) { return (info && info.frames) || [] }).catch(function () { return [] })
      : Promise.resolve([]),
  ]).then(function (r) {
    const meta = r[0]
    const data = {
      fileSize: (meta && meta.file_size) || item.file_size || 0,
      rating: meta ? meta.rating : (item.rating ?? null),
      ext: flattenExtInfo(r[1]),
      site: r[2],
      frames: r[3],
    }
    _infoCache.set(item.media_id, data)
    if (seq !== _infoSeq) return
    infoBoard.loading = false
    applyInfo(data)
  })
}

function applyInfo(data) {
  infoBoard.site = data.site
  infoBoard.ext = data.ext
  infoBoard.frames = data.frames
  infoBoard.fileSize = data.fileSize
  infoBoard.rating = data.rating
}

// 板に出しているアイテム（出したときの中央のもの。その後に一覧が読み直されても同じメディアならそれを返す）
function infoItem() {
  const item = itemAt(infoBoard.index)
  return item && item.media_id === infoBoard.mediaId ? item : null
}

// Extension ごとの情報を 1 列に並べる（空の値は出さない）
function flattenExtInfo(list) {
  const out = []
  for (const ext of list || []) {
    for (const f of ext.fields) {
      if (f.value === '') continue
      out.push({ id: ext.extensionId + ':' + f.key, label: f.label, value: f.value, from: ext.name })
    }
  }
  return out
}

// 板の★で評価を変えた（<rating-stars> が本体に書く）。一覧のアイテムと覚えた分も合わせる
function onBoardRating(rating) {
  infoBoard.rating = rating
  const item = itemAt(infoBoard.index)
  if (item && item.media_id === infoBoard.mediaId) item.rating = rating
  const cached = _infoCache.get(infoBoard.mediaId)
  if (cached) cached.rating = rating
}

// コンタクトシートのコマを、像の前に弧で並べる（カバーフローと同じく立体に見せる）。中央がいちばん手前で、両端に行くほど
// 奥へ下がる（並ぶ曲線は SHEET_ARC_DEPTH_PX で決める）。コマの向きは曲線とは別に、正面寄りに少しだけ外へ向ける（SHEET_TILT_MAX_DEG）。
// 曲線に沿って向けると、端のコマが斜めを向きすぎて見づらかった（ユーザーと決めた）。
// 弧の進み具合は、隣のコマとの差を SHEET_ARC_STEP までにする（コマが少ない動画で、端までに急に曲がらないように）
const SHEET_ARC_DEPTH_PX = 360
// 真ん中を下げる深さ（両端の高さはそのままで、真ん中ほど下げる）。奥行きだけだと上下の動きが小さく、並ぶ線が弧に見えにくかった
const SHEET_ARC_DROP_PX = 44
const SHEET_TILT_MAX_DEG = 12
const SHEET_ARC_STEP = 0.3
// .cf-sheet の perspective（01-flow.css）と同じ値。奥のコマが遠近で小さく・真ん中へ寄って見える量の計算に使う
const SHEET_PERSPECTIVE_PX = 1400
// 隣のコマとの見た目の隙間（px）と、1 コマの幅の上限・下限
const SHEET_GAP_VISUAL_PX = 12
const SHEET_FRAME_MAX_PX = 160
const SHEET_FRAME_MIN_PX = 64

// コマの幅と置き場所をまとめて決める（n が変わったときだけ計算し直す）。
// 奥（z < 0）のコマは遠近で perspective / (perspective - z) 倍に小さく見え、真ん中へ寄って見える。各コマの見た目の幅を
// 足し合わせて見た目の中心を決め、そこへ来るよう外へずらす（隣との見た目の隙間がどこも同じになる。ユーザーと決めた）
let _sheetLayout = { n: -1, maxW: -1, w: 0, items: [] }
function sheetLayout(n) {
  const maxW = Math.max(240, (infoBoard.sheetMaxW || 1200))
  if (_sheetLayout.n === n && _sheetLayout.maxW === maxW) return _sheetLayout
  const half = (n - 1) / 2
  const step = half > 0 ? Math.min(SHEET_ARC_STEP, 1 / half) : 0
  const raw = []
  for (let i = 0; i < n; i++) {
    const u = (i - half) * step // 両端で最大 ±1
    const z = -u * u * SHEET_ARC_DEPTH_PX
    raw.push({ u: u, z: z, scale: SHEET_PERSPECTIVE_PX / (SHEET_PERSPECTIVE_PX - z) })
  }
  // 見た目の幅の合計が使える幅に収まるよう、1 コマの幅を決める
  const scaleSum = raw.reduce(function (a, r) { return a + r.scale }, 0)
  const w = Math.max(SHEET_FRAME_MIN_PX, Math.min(SHEET_FRAME_MAX_PX, (maxW - SHEET_GAP_VISUAL_PX * (n - 1)) / scaleSum))
  const total = w * scaleSum + SHEET_GAP_VISUAL_PX * (n - 1)
  let x = -total / 2
  const items = raw.map(function (r, i) {
    const vw = w * r.scale
    const center = x + vw / 2 // 見た目の中心（列の真ん中から）
    x += vw + SHEET_GAP_VISUAL_PX
    // 平らに並べたときの中心（flex の位置。隙間は SHEET_GAP_VISUAL_PX）から、見た目の中心へ来るようにずらす
    const flat = (i - half) * (w + SHEET_GAP_VISUAL_PX)
    return { u: r.u, z: r.z, dx: center / r.scale - flat }
  })
  _sheetLayout = { n: n, maxW: maxW, w: w, items: items }
  return _sheetLayout
}

// 計算だけでは、奥のコマの見た目の大きさが合わない（回転・視点の高さなどで、式より小さく見える）。そこで、出したあとに
// 実際の見た目の位置と幅を測り、隣との見た目の隙間が等しくなるよう、足りない分を足す（sheetFix）
const sheetFix = reactive({ key: '', dx: [] })
function sheetFixKey(n) { return infoBoard.mediaId + ':' + n + ':' + (infoBoard.sheetMaxW || 0) }

function fixSheetGaps() {
  if (!_rootEl || !infoBoard.visible) return
  const els = Array.from(_rootEl.querySelectorAll('.cf-sheet .cf-sheet__frame'))
  const n = els.length
  if (n < 2 || n !== infoBoard.frames.length) return
  const layout = sheetLayout(n)
  const key = sheetFixKey(n)
  const prev = sheetFix.key === key ? sheetFix.dx.slice() : new Array(n).fill(0)
  const rects = els.map(function (e) { return e.getBoundingClientRect() })
  const widths = rects.map(function (r) { return r.width })
  const centers = rects.map(function (r) { return r.left + r.width / 2 })
  // 今の見た目の幅のまま、隙間を SHEET_GAP_VISUAL_PX にそろえたときの中心（全体の真ん中は今のまま）
  const total = widths.reduce(function (a, v) { return a + v }, 0) + SHEET_GAP_VISUAL_PX * (n - 1)
  const mid = (centers[0] - widths[0] / 2 + centers[n - 1] + widths[n - 1] / 2) / 2
  let x = mid - total / 2
  const next = prev.map(function (d, i) {
    const want = x + widths[i] / 2
    x += widths[i] + SHEET_GAP_VISUAL_PX
    // 見た目で動かしたい量を、そのコマの縮み方（見た目の幅 / 元の幅）で割って、ずらす量に直す
    const scale = widths[i] / layout.w || 1
    return d + (want - centers[i]) / scale
  })
  sheetFix.key = key
  sheetFix.dx = next
}

// コマが出たら（出し直したら）、描かれてから 2 回測って合わせる（1 回目のずれ方で縮み方が少し変わるため）
watch(function () { return [infoBoard.visible, infoBoard.mediaId, infoBoard.frames.length, infoBoard.sheetMaxW] }, function () {
  if (!infoBoard.visible || infoBoard.frames.length < 2) return
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      fixSheetGaps()
      requestAnimationFrame(function () { requestAnimationFrame(fixSheetGaps) })
    })
  })
})

function sheetFrameStyle(i, n) {
  const layout = sheetLayout(n)
  const it = layout.items[i]
  const extra = sheetFix.key === sheetFixKey(n) ? (sheetFix.dx[i] || 0) : 0
  const deg = it.u * SHEET_TILT_MAX_DEG
  const dy = (1 - it.u * it.u) * SHEET_ARC_DROP_PX
  return {
    width: layout.w.toFixed(1) + 'px',
    transform: 'translateX(' + (it.dx + extra).toFixed(1) + 'px) translateY(' + dy.toFixed(1) + 'px) translateZ(' + it.z.toFixed(1) + 'px) rotateY(' + deg.toFixed(1) + 'deg)',
    zIndex: String(100 - Math.round(Math.abs(it.u) * 50)),
  }
}

// コンタクトシートのコマを押すと、上の像の所でそのコマの位置から 5 秒を流す（<preview-clip>）。ダブルクリックで専用ビューアーが
// その位置から再生する（ユーザーと決めた）。板が消える（マウスが外れる・中央が動く）と止める
function onInfoFrameClick(frame) {
  if (!infoBoard.mediaId) return
  sheetPreview.mediaId = infoBoard.mediaId
  sheetPreview.startSec = frame.timeSec
}

function onInfoFrameDblClick(frame) {
  const index = infoBoard.index
  hideInfoBoard()
  openPlayer(index, frame.timeSec)
}

// 窓の大きさが変わったら置き直す
window.addEventListener('resize', function () { if (infoBoard.visible) placeInfoBoard() })

// コンタクトシート・ライブラリ・評価が変わったら、覚えた分を捨てる（次に出すときに読み直す）
api.events.onContactSheetUpdate(function (p) { if (p && p.mediaId) _infoCache.delete(p.mediaId) }).catch(function () {})
api.events.onLibraryChanged(function () { _infoCache.clear() }).catch(function () {})
api.events.onMediaRatingChanged(function (p) {
  if (!p || !p.mediaId) return
  const cached = _infoCache.get(p.mediaId)
  if (cached) cached.rating = p.rating
  if (infoBoard.mediaId === p.mediaId) infoBoard.rating = p.rating
}).catch(function () {})
