/**
 * 弱网离线队列（T1-02 强化版）：
 * 1. 每条记录携带 clientRequestId（UUID），后端按唯一索引幂等防重，超时重传也不会产生双倍记录；
 * 2. 遇到 auth（401 登录态过期）时暂停同步并保留待传记录，重新登录后继续自动补传，绝不丢数据；
 * 3. 遇到业务错误不再静默丢弃，而是标记 failed 并保留错误原因，供护士在待同步弹窗中人工重试或确认放弃。
 * 存储结构：[{ id, type, payload, label, createdAt, status: 'pending'|'failed', errorMsg, retryCount }]
 */
import { recordIntakeApi, recordOutputApi } from '../api/record'

const STORAGE_KEY = 'offline_record_queue'

let flushing = false

export function generateClientRequestId() {
  const ts = Date.now().toString(36)
  const rand1 = Math.random().toString(36).slice(2, 10)
  const rand2 = Math.random().toString(36).slice(2, 8)
  return `req_${ts}_${rand1}_${rand2}`
}

export function getQueue() {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY)
    return Array.isArray(raw) ? raw : []
  } catch (e) {
    return []
  }
}

function saveQueue(list) {
  try {
    uni.setStorageSync(STORAGE_KEY, list)
  } catch (e) {
    // ignore
  }
}

export function queueCount() {
  return getQueue().length
}

export function pendingQueueCount() {
  return getQueue().filter(item => item.status !== 'failed').length
}

export function failedQueueCount() {
  return getQueue().filter(item => item.status === 'failed').length
}

/**
 * 记录入队
 * @param {'intake'|'output'} type
 * @param {Object} payload 提交给后端的完整参数（自动补齐 clientRequestId）
 * @param {String} label 便于用户识别的描述，如「03床 张三 · 水 150ml」
 */
export function enqueueRecord(type, payload, label) {
  const list = getQueue()
  const safePayload = {
    ...payload,
    clientRequestId: payload?.clientRequestId || generateClientRequestId()
  }
  // 同一 clientRequestId 不重复入队
  if (list.some(item => item.payload?.clientRequestId === safePayload.clientRequestId)) {
    return list.length
  }
  list.push({
    id: safePayload.clientRequestId,
    type,
    payload: safePayload,
    label: label || '',
    createdAt: Date.now(),
    status: 'pending',
    errorMsg: '',
    retryCount: 0
  })
  saveQueue(list)
  return list.length
}

export function discardQueueItem(id) {
  const list = getQueue().filter(item => item.id !== id)
  saveQueue(list)
  return list
}

function updateItem(id, patch) {
  const list = getQueue().map(item => (item.id === id ? { ...item, ...patch } : item))
  saveQueue(list)
  return list
}

/**
 * 重置失败项为 pending 并立即补传
 */
export async function retryAllFailed() {
  const list = getQueue().map(item => (item.status === 'failed' ? { ...item, status: 'pending', errorMsg: '' } : item))
  saveQueue(list)
  return flushQueue({ includeFailed: true })
}

/**
 * 尝试补传队列，全部清空返回 true
 */
export async function flushQueue(options = {}) {
  if (flushing) return false
  const list = getQueue()
  if (list.length === 0) return true

  // 没有 token 时不白试，等用户重新登录
  if (!uni.getStorageSync('token')) {
    return false
  }

  flushing = true
  let successCount = 0
  let blocked = false

  for (const item of list) {
    if (!options.includeFailed && item.status === 'failed') {
      continue
    }
    try {
      if (item.type === 'intake') {
        await recordIntakeApi(item.payload)
      } else if (item.type === 'output') {
        await recordOutputApi(item.payload)
      }
      discardQueueItem(item.id)
      successCount++
    } catch (e) {
      const kind = e?.kind
      if (kind === 'network' || kind === 'timeout' || kind === 'server') {
        // 仍然没网或服务暂不可用，停止本轮补传，保留队列
        blocked = true
        break
      }
      if (kind === 'auth') {
        // 登录态过期：绝不丢弃数据，停止本轮等待重新登录
        blocked = true
        break
      }
      // 业务错误（如患者已出院、管辖权变更等）：标记 failed 并保留原因，绝不静默删除
      updateItem(item.id, {
        status: 'failed',
        errorMsg: e?.message || '同步失败，请核对后重试',
        retryCount: (item.retryCount || 0) + 1
      })
    }
  }

  flushing = false

  if (successCount > 0) {
    uni.showToast({
      title: `已补传 ${successCount} 条离线记录`,
      icon: 'none'
    })
  }
  return blocked ? false : getQueue().length === 0
}

/**
 * 应用启动时挂载：网络恢复 / 启动时自动补传
 */
export function initOfflineSync() {
  uni.onNetworkStatusChange((res) => {
    if (res.isConnected) {
      flushQueue()
    }
  })

  setTimeout(() => {
    if (pendingQueueCount() > 0) {
      flushQueue()
    }
  }, 3000)
}
