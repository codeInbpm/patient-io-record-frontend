/**
 * 床号自然序比较器（与后端 BedNoComparator 对齐）
 * 解决字符串字典序下 "19床" 排在 "1床" 前面、"10床" 排在 "2床" 前面的问题。
 */
const TOKEN_RE = /^([^\d]*)(\d+)(.*)$/

export function compareBedNo(a, b) {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1

  const sa = String(a).trim()
  const sb = String(b).trim()
  if (sa === sb) return 0

  const ma = TOKEN_RE.exec(sa)
  const mb = TOKEN_RE.exec(sb)

  if (ma && mb) {
    const prefixA = ma[1] || ''
    const prefixB = mb[1] || ''
    if (prefixA.toLowerCase() !== prefixB.toLowerCase()) {
      if (!prefixA) return -1
      if (!prefixB) return 1
      return prefixA.localeCompare(prefixB, 'zh-CN', { sensitivity: 'base' })
    }
    const numA = Number(ma[2])
    const numB = Number(mb[2])
    if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
      return numA - numB
    }
    return (ma[3] || '').localeCompare(mb[3] || '', 'zh-CN', { sensitivity: 'base' })
  }

  if (ma) return -1
  if (mb) return 1
  return sa.localeCompare(sb, 'zh-CN', { sensitivity: 'base' })
}
