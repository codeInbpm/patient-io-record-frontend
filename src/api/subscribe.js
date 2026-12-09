import { request } from '../utils/request'

/**
 * 获取当前用户的订阅消息蓄水池配额与开关状态
 */
export function getSubscribeStatusApi() {
  return request({
    url: '/v1/subscribe/status',
    method: 'GET',
    silent: true
  })
}

/**
 * 上报 requestSubscribeMessage 授权结果（静默蓄水 / 手动补充）
 */
export function reportSubscribeApi(data) {
  return request({
    url: '/v1/subscribe/report',
    method: 'POST',
    data,
    silent: true
  })
}

/**
 * 切换某类提醒的开启/关闭状态
 */
export function toggleSubscribeApi(data) {
  return request({
    url: '/v1/subscribe/toggle',
    method: 'POST',
    data
  })
}
