// ── 情報のモーダル（T270） ─────────────────────────────────────
// 情報の板をクリックすると開く。そのアイテムのすべての情報（基本・画像・撮影（EXIF）・動画・Extension の情報）を出し、
// 評価（★）とタグはここで変えられる（Skin が変えられるのは評価とタグの付け外しだけ。T287）。
// 外側のクリック・Esc・✕ で閉じる

const infoModal = reactive({ open: false, mediaId: null, loading: false, meta: null, ext: [] })
let _modalSeq = 0

function openInfoModal() {
  const item = infoItem()
  if (!item) return
  const seq = ++_modalSeq
  hideInfoBoard()
  hoveredIndex.value = -1
  infoModal.open = true
  infoModal.mediaId = item.media_id
  infoModal.loading = true
  infoModal.meta = null
  infoModal.ext = []
  Promise.all([
    api.media.getMetadata(item.media_id),
    api.media.getExtInfo(item.media_id).catch(function () { return [] }),
  ]).then(function (r) {
    if (seq !== _modalSeq) return
    infoModal.meta = r[0]
    infoModal.ext = r[1] || []
    infoModal.loading = false
  }).catch(function (e) {
    if (seq !== _modalSeq) return
    infoModal.loading = false
    console.error('[skin-coverflow] 情報を読めませんでした:', e)
  })
}

function closeInfoModal() {
  _modalSeq++
  infoModal.open = false
  infoModal.mediaId = null
  if (_rootEl) _rootEl.focus({ preventScroll: true })
}

// モーダルの★で評価を変えた。一覧のアイテム・板の覚えた分も合わせる
function onModalRating(rating) {
  if (infoModal.meta) infoModal.meta.rating = rating
  const item = itemAt(target.value)
  if (item && item.media_id === infoModal.mediaId) item.rating = rating
  const cached = _infoCache.get(infoModal.mediaId)
  if (cached) cached.rating = rating
}

function formatDateTime(v) {
  if (!v) return ''
  // EXIF の "YYYY:MM:DD HH:MM:SS" も読めるように
  const d = new Date(String(v).replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3'))
  if (isNaN(d.getTime())) return String(v)
  return d.toLocaleString(api.i18n.locale === 'en' ? 'en-US' : 'ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

// 出す項目を節ごとに組み立てる。値の無い項目と、項目が 1 つも無い節は出さない
function infoModalSections() {
  const m = infoModal.meta
  if (!m) return []
  const t = api.i18n.t
  const row = function (key, value) { return value === null || value === undefined || value === '' ? null : { label: t('coverflow.modal.' + key), value: String(value) } }
  const item = itemAt(target.value)
  const sections = [
    {
      id: 'basic',
      title: t('coverflow.modal.basic'),
      rows: [
        row('filename', m.filename),
        row('type', item && item.media_id === m.media_id ? typeLabel(item) : m.media_type),
        row('resolution', m.width && m.height ? m.width + ' × ' + m.height : null),
        row('duration', m.duration_ms ? formatDuration(m.duration_ms) : null),
        row('size', m.file_size ? formatBytes(m.file_size) : null),
        row('mtime', formatDateTime(m.mtime)),
        row('imported', formatDateTime(m.imported_at)),
        row('path', m.full_path),
        row('url', m.source_url),
      ],
    },
    {
      id: 'image',
      title: t('coverflow.modal.image'),
      rows: [
        row('format', m.format),
        row('colorSpace', m.color_space),
        row('bitDepth', m.bit_depth),
        row('alpha', m.has_alpha === null || m.has_alpha === undefined ? null : t(m.has_alpha ? 'coverflow.modal.yes' : 'coverflow.modal.no')),
      ],
    },
    {
      id: 'exif',
      title: t('coverflow.modal.exif'),
      rows: [
        row('camera', [m.exif_make, m.exif_model].filter(Boolean).join(' ')),
        row('taken', formatDateTime(m.exif_datetime_original)),
        row('exposure', m.exif_exposure_time),
        row('fNumber', m.exif_f_number),
        row('iso', m.exif_iso),
        row('focalLength', m.exif_focal_length),
        row('gps', m.exif_gps_lat !== null && m.exif_gps_lat !== undefined && m.exif_gps_lon !== null && m.exif_gps_lon !== undefined ? m.exif_gps_lat.toFixed(5) + ', ' + m.exif_gps_lon.toFixed(5) : null),
      ],
    },
    {
      id: 'video',
      title: t('coverflow.modal.video'),
      rows: [
        row('codec', m.codec),
        row('frameRate', m.frame_rate ? (Math.round(m.frame_rate * 100) / 100) + ' fps' : null),
        row('bitrate', m.video_bitrate_kbps ? m.video_bitrate_kbps + ' kbps' : null),
        row('audio', m.audio_codec),
      ],
    },
  ]
  for (const ext of infoModal.ext) {
    sections.push({
      id: 'ext:' + ext.extensionId,
      title: ext.name,
      rows: ext.fields.filter(function (f) { return f.value !== '' }).map(function (f) { return { label: f.label, value: f.value } }),
    })
  }
  return sections
    .map(function (s) { return { id: s.id, title: s.title, rows: s.rows.filter(Boolean) } })
    .filter(function (s) { return s.rows.length > 0 })
}
