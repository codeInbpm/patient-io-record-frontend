import request from '../utils/request'

export function getBedsByWardApi(wardId) {
  return request({
    url: `/v1/beds/by-ward/${wardId}`,
    method: 'GET'
  })
}

/**
 * 病区床位矩阵（带在床患者信息，用于绑定页二次核对）
 */
export function getBedMatrixApi(wardId) {
  return request({
    url: `/v1/beds/visual-matrix/${wardId}`,
    method: 'GET',
    silent: true
  })
}

export function createBedApi(data) {
  return request({
    url: '/v1/beds/create',
    method: 'POST',
    data
  })
}

export function deleteBedApi(bedId) {
  return request({
    url: `/v1/beds/${bedId}`,
    method: 'DELETE'
  })
}

export function getBedTransferOptionsApi(patientId, wardId) {
  const query = wardId ? `?patientId=${patientId}&wardId=${wardId}` : `?patientId=${patientId}`
  return request({
    url: `/v1/bed-transfers/options${query}`,
    method: 'GET'
  })
}

export function submitBedTransferApi(data) {
  return request({
    url: '/v1/bed-transfers',
    method: 'POST',
    data
  })
}

export function getPatientBedTransfersApi(patientId) {
  return request({
    url: `/v1/bed-transfers/patient/${patientId}`,
    method: 'GET',
    silent: true
  })
}

export function getPendingConfirmTransfersApi(wardId) {
  return request({
    url: `/v1/bed-transfers/pending-confirm?wardId=${wardId}`,
    method: 'GET',
    silent: true
  })
}

export function confirmBedTransferApi(transferId, data) {
  return request({
    url: `/v1/bed-transfers/${transferId}/confirm`,
    method: 'POST',
    data
  })
}
