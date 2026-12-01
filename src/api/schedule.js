import request from '../utils/request'

/**
 * 获取我的本周排班 + 选中日期的上一班/下一班交接人
 * @param {Object} params { weekStart?, date?, wardId? }
 */
export function getMyWeekScheduleApi(params = {}) {
  return request({
    url: '/v1/schedule/my-week',
    method: 'GET',
    params
  })
}

/**
 * 获取病区整周排班矩阵（同步后台排班表）
 * @param {Object} params { wardId?, weekStart? }
 */
export function getWardWeekScheduleApi(params = {}) {
  return request({
    url: '/v1/schedule/ward-week',
    method: 'GET',
    params
  })
}
