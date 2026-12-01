/**
 * 3 分钟内短时防重复录入校验（T1-07）
 * 同一患者 + 相同类别 + 相同品名/类型 + 相同数量，在 3 分钟内再次提交时触发二次确认，防止连点或误重录。
 */
const STORAGE_KEY = 'recent_submit_guard_v1'
const WINDOW_MS = 3 * 60 * 1000

function loadEntries() {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY)
    const now = Date.now()
    return Array.isArray(raw) ? raw.filter(item => now - item.at <= WINDOW_MS) : []
  } catch (e) {
    return []
  }
}

function saveEntries(list) {
  try {
    uni.setStorageSync(STORAGE_KEY, list.slice(-30))
  } catch (e) {
    // ignore
  }
}

export function findRecentDuplicate({ patientId, kind, key, amount }) {
  const list = loadEntries()
  const now = Date.now()
  return list.find(item =>
    String(item.patientId) === String(patientId) &&
    item.kind === kind &&
    item.key === key &&
    Number(item.amount) === Number(amount) &&
    now - item.at <= WINDOW_MS
  ) || null
}

export function markRecentSubmit({ patientId, kind, key, amount }) {
  const list = loadEntries()
  list.push({
    patientId: String(patientId),
    kind,
    key,
    amount: Number(amount),
    at: Date.now()
  })
  saveEntries(list)
}

export function confirmIfDuplicate({ patientId, kind, key, amount, label }) {
  const hit = findRecentDuplicate({ patientId, kind, key, amount })
  if (!hit) return Promise.resolve(true)
  const mins = Math.max(1, Math.round((Date.now() - hit.at) / 60000))
  return new Promise((resolve) => {
    uni.showModal({
      title: '疑似重复录入',
      content: `约 ${mins} 分钟前刚为该患者记录过「${label}」，确认要再记一笔吗？`,
      confirmText: '仍然记录',
      cancelText: '取消',
      success: (res) => resolve(Boolean(res.confirm)),
      fail: () => resolve(false)
    })
  })
}
