<template>
  <view class="pcm-mask" v-if="visible" @tap="close">
    <view class="pcm-box" @tap.stop>
      <view class="pcm-header">
        <text class="pcm-title">📝 录入住院病患档案</text>
        <text class="pcm-close" @tap="close">✕</text>
      </view>

      <scroll-view scroll-y class="pcm-scroll">
        <!-- 1. 住院号与病患姓名 -->
        <view class="pcm-row-2">
          <view class="pcm-group flex-1">
            <text class="pcm-label">住院号 *</text>
            <input class="pcm-input" v-model="form.hospitalNo" placeholder="如：ZY202611003" />
          </view>
          <view class="pcm-group flex-1 ml-16">
            <text class="pcm-label">病患姓名 *</text>
            <input class="pcm-input" v-model="form.patientName" placeholder="如：张三" />
          </view>
        </view>

        <!-- 2. 性别与年龄 -->
        <view class="pcm-row-2 mt-16">
          <view class="pcm-group flex-1">
            <text class="pcm-label">性别</text>
            <view class="pcm-gender-row">
              <view :class="['pcm-gender-btn', form.gender === 1 ? 'active' : '']" @tap="form.gender = 1">男</view>
              <view :class="['pcm-gender-btn', form.gender === 2 ? 'active' : '']" @tap="form.gender = 2">女</view>
            </view>
          </view>
          <view class="pcm-group flex-1 ml-16">
            <text class="pcm-label">年龄</text>
            <view class="pcm-stepper">
              <view class="pcm-step-btn" @tap="form.age = Math.max(0, Number(form.age || 0) - 1)">-</view>
              <input class="pcm-age-input" type="number" v-model="form.age" />
              <view class="pcm-step-btn" @tap="form.age = Math.min(120, Number(form.age || 0) + 1)">+</view>
            </view>
          </view>
        </view>

        <!-- 3. 群体类别与入院方式 -->
        <view class="pcm-row-2 mt-16">
          <view class="pcm-group flex-1">
            <text class="pcm-label">群体类别</text>
            <picker :range="patientTypeOptions" range-key="label" :value="patientTypeIndex" @change="onPatientTypePick">
              <view class="pcm-picker"><text>{{ currentPatientTypeLabel }}</text><text class="pcm-arrow">▼</text></view>
            </picker>
          </view>
          <view class="pcm-group flex-1 ml-16">
            <text class="pcm-label">入院方式</text>
            <picker :range="admissionTypeOptions" range-key="label" :value="admissionTypeIndex" @change="onAdmissionTypePick">
              <view class="pcm-picker"><text>{{ currentAdmissionTypeLabel }}</text><text class="pcm-arrow">▼</text></view>
            </picker>
          </view>
        </view>

        <!-- 4. 所属病区与所在床位 -->
        <view class="pcm-row-2 mt-16">
          <view class="pcm-group flex-1">
            <text class="pcm-label">所属病区 *</text>
            <picker :range="wardList" range-key="wardName" :value="currentWardPickerIndex" @change="onFormWardPick">
              <view class="pcm-picker">
                <text class="pcm-ellipsis">{{ currentWardPickerLabel }}</text>
                <text class="pcm-arrow">▼</text>
              </view>
            </picker>
          </view>
          <view class="pcm-group flex-1 ml-16">
            <text class="pcm-label">所在床位 *</text>
            <picker :range="availableBeds" range-key="bedNo" :value="currentBedPickerIndex" @change="onBedPick">
              <view class="pcm-picker">
                <text class="pcm-ellipsis" :class="!selectedBed ? 'pcm-placeholder' : ''">
                  {{ selectedBed ? selectedBed.bedNo : (availableBeds.length > 0 ? '选择空床' : '无可用空床') }}
                </text>
                <text class="pcm-arrow">▼</text>
              </view>
            </picker>
          </view>
        </view>

        <!-- 5. 护理级别与测出入量医嘱 -->
        <view class="pcm-row-2 mt-16">
          <view class="pcm-group flex-1">
            <text class="pcm-label">护理级别</text>
            <picker :range="nursingLevelOptions" range-key="label" :value="nursingLevelIndex" @change="onNursingLevelPick">
              <view class="pcm-picker"><text>{{ currentNursingLevelLabel }}</text><text class="pcm-arrow">▼</text></view>
            </picker>
          </view>
          <view class="pcm-group flex-1 ml-16">
            <text class="pcm-label">测出入量医嘱</text>
            <view class="pcm-switch-row">
              <text :class="['pcm-sw-text', !form.needIoRecordBool ? 'active' : '']">不测</text>
              <switch :checked="form.needIoRecordBool" color="#1677ff" @change="form.needIoRecordBool = $event.detail.value" />
              <text :class="['pcm-sw-text', form.needIoRecordBool ? 'active' : '']">开启监测</text>
            </view>
          </view>
        </view>

        <!-- 5.1 一级护理附加状态（仅选择一级护理时显示） -->
        <view class="pcm-level1 mt-16" v-if="isLevel1Nursing">
          <view class="pcm-level1-head">
            <view class="pcm-level1-title">
              <view class="pcm-level1-mark"></view>
              <text>一级护理附加状态</text>
            </view>
            <text class="pcm-level1-tip">按医嘱设置</text>
          </view>

          <view class="pcm-level1-list">
            <!-- 心电监测：独立开关 -->
            <view class="pcm-flag">
              <text class="pcm-flag-name">心电监测</text>
              <view :class="['pcm-seg', 'pcm-seg-2', form.ecgMonitoring === 1 ? 'pos-2' : 'pos-1']">
                <view :class="['pcm-seg-thumb', form.ecgMonitoring === 1 ? 'tone-info' : '']"></view>
                <view :class="['pcm-seg-opt', form.ecgMonitoring === 0 ? 'is-on' : '']" @tap="form.ecgMonitoring = 0">否</view>
                <view :class="['pcm-seg-opt', form.ecgMonitoring === 1 ? 'is-on tone-info' : '']" @tap="form.ecgMonitoring = 1">是</view>
              </view>
            </view>

            <!-- 病情状态：告病重 / 告病危 互斥，合并为一组单选 -->
            <view class="pcm-flag">
              <text class="pcm-flag-name">病情状态</text>
              <view :class="['pcm-seg', 'pcm-seg-3', severityPosClass]">
                <view :class="['pcm-seg-thumb', severityThumbTone]"></view>
                <view :class="['pcm-seg-opt', severity === 'NONE' ? 'is-on' : '']" @tap="setSeverity('NONE')">无</view>
                <view :class="['pcm-seg-opt', severity === 'SERIOUS' ? 'is-on tone-warn' : '']" @tap="setSeverity('SERIOUS')">告病重</view>
                <view :class="['pcm-seg-opt', severity === 'CRITICAL' ? 'is-on tone-danger' : '']" @tap="setSeverity('CRITICAL')">告病危</view>
              </view>
            </view>
          </view>
        </view>

        <!-- 6. 留置管路 -->
        <view class="pcm-group mt-16">
          <text class="pcm-label">留置管路</text>
          <view class="pcm-tubes-row">
            <view
              v-for="t in drainageTubeOptions"
              :key="t.value"
              :class="['pcm-tube-chip', selectedTubes.includes(t.value) ? 'active' : '']"
              @tap="toggleTube(t.value)"
            >
              <text>{{ selectedTubes.includes(t.value) ? '✓ ' : '' }}{{ t.label }}</text>
            </view>
          </view>
          <view class="pcm-custom-tube-wrap">
            <input
              class="pcm-input"
              v-model="customTubeInput"
              placeholder="其他管路，可手动输入（多个用逗号或顿号分隔）"
              maxlength="60"
            />
          </view>
        </view>

        <!-- 7. 入院日期 -->
        <view class="pcm-group mt-16">
          <text class="pcm-label">入院日期 *</text>
          <picker mode="date" :value="form.admissionDate" :end="todayStr" @change="form.admissionDate = $event.detail.value">
            <view class="pcm-picker"><text>📅 {{ form.admissionDate }}</text><text class="pcm-arrow">▼</text></view>
          </picker>
        </view>

        <!-- 8. 临床诊断 -->
        <view class="pcm-group mt-16">
          <text class="pcm-label">临床诊断</text>
          <textarea class="pcm-textarea" v-model="form.diagnosis" placeholder="如：胃癌术后、胆囊结石伴急性胆囊炎" />
        </view>
      </scroll-view>

      <view class="pcm-footer">
        <button class="pcm-btn cancel" @tap="close">取消</button>
        <button class="pcm-btn confirm" :loading="saving" @tap="handleSave">保存</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { getWardsApi } from '../api/ward'
import { getBedsByWardApi } from '../api/bed'
import { createPatientApi } from '../api/patient'
import { formatDate } from '../utils/date'

const props = defineProps({
  visible: { type: Boolean, default: false },
  defaultWardId: { type: [Number, String], default: null },
  wards: { type: Array, default: () => [] }
})

const emit = defineEmits(['update:visible', 'saved'])

const todayStr = computed(() => formatDate())
const wardList = ref([])
const availableBeds = ref([])
const selectedBed = ref(null)
const selectedTubes = ref([])
const customTubeInput = ref('')
const saving = ref(false)

const patientTypeOptions = [
  { label: '成人', value: 'ADULT' },
  { label: '老年', value: 'ELDERLY' },
  { label: '儿童', value: 'CHILD' },
  { label: '婴儿', value: 'INFANT' },
  { label: '孕产妇', value: 'MATERNAL' }
]
const admissionTypeOptions = [
  { label: '平诊', value: 'ROUTINE' },
  { label: '急诊', value: 'EMERGENCY' }
]
const nursingLevelOptions = [
  { label: '特级护理', value: 'SPECIAL' },
  { label: '一级护理', value: 'LEVEL_1' },
  { label: '二级护理', value: 'LEVEL_2' },
  { label: '三级护理', value: 'LEVEL_3' }
]
const drainageTubeOptions = [
  { label: '留置导尿管', value: 'CATHER' },
  { label: '胃肠减压管', value: 'GASTRIC' },
  { label: '引流管(胸/腹腔)', value: 'DRAINAGE' }
]

const form = ref({
  hospitalNo: '',
  patientName: '',
  gender: 1,
  age: 50,
  patientType: 'ADULT',
  admissionType: 'ROUTINE',
  wardId: null,
  bedId: null,
  nursingLevel: 'LEVEL_2',
  ecgMonitoring: 0,
  seriouslyIll: 0,
  criticallyIll: 0,
  needIoRecordBool: true,
  admissionDate: formatDate(),
  diagnosis: ''
})

const patientTypeIndex = computed(() => Math.max(0, patientTypeOptions.findIndex(o => o.value === form.value.patientType)))
const currentPatientTypeLabel = computed(() => patientTypeOptions[patientTypeIndex.value]?.label || '成人')
const admissionTypeIndex = computed(() => Math.max(0, admissionTypeOptions.findIndex(o => o.value === form.value.admissionType)))
const currentAdmissionTypeLabel = computed(() => admissionTypeOptions[admissionTypeIndex.value]?.label || '平诊')
const nursingLevelIndex = computed(() => Math.max(0, nursingLevelOptions.findIndex(o => o.value === form.value.nursingLevel)))
const currentNursingLevelLabel = computed(() => nursingLevelOptions[nursingLevelIndex.value]?.label || '二级护理')
const isLevel1Nursing = computed(() => form.value.nursingLevel === 'LEVEL_1')

// 告病重 / 告病危 为互斥状态，界面上合并为一组单选，提交时仍还原为两个字段
const severity = computed(() => {
  if (form.value.criticallyIll === 1) return 'CRITICAL'
  if (form.value.seriouslyIll === 1) return 'SERIOUS'
  return 'NONE'
})
const severityPosClass = computed(() => ({ NONE: 'pos-1', SERIOUS: 'pos-2', CRITICAL: 'pos-3' }[severity.value]))
const severityThumbTone = computed(() => ({ NONE: '', SERIOUS: 'tone-warn', CRITICAL: 'tone-danger' }[severity.value]))
function setSeverity(val) {
  form.value.seriouslyIll = val === 'SERIOUS' ? 1 : 0
  form.value.criticallyIll = val === 'CRITICAL' ? 1 : 0
}
const currentWardPickerIndex = computed(() => Math.max(0, wardList.value.findIndex(w => String(w.id) === String(form.value.wardId))))
const currentWardPickerLabel = computed(() => wardList.value[currentWardPickerIndex.value]?.wardName || '选择病区')
const currentBedPickerIndex = computed(() => Math.max(0, availableBeds.value.findIndex(b => String(b.id) === String(form.value.bedId))))

watch(() => props.visible, async (open) => {
  if (!open) return
  if (props.wards && props.wards.length > 0) {
    wardList.value = props.wards
  } else if (wardList.value.length === 0) {
    try {
      wardList.value = (await getWardsApi()) || []
    } catch (e) {
      wardList.value = []
    }
  }
  const initialWardId = props.defaultWardId || wardList.value[0]?.id || null
  form.value = {
    hospitalNo: '',
    patientName: '',
    gender: 1,
    age: 50,
    patientType: 'ADULT',
    admissionType: 'ROUTINE',
    wardId: initialWardId,
    bedId: null,
    nursingLevel: 'LEVEL_2',
    ecgMonitoring: 0,
    seriouslyIll: 0,
    criticallyIll: 0,
    needIoRecordBool: true,
    admissionDate: formatDate(),
    diagnosis: ''
  }
  selectedTubes.value = []
  customTubeInput.value = ''
  if (initialWardId) {
    await loadAvailableBeds(initialWardId)
  }
})

async function loadAvailableBeds(wardId) {
  try {
    const beds = await getBedsByWardApi(wardId)
    availableBeds.value = (beds || []).filter(b => b.status === 0)
    selectedBed.value = availableBeds.value[0] || null
    form.value.bedId = selectedBed.value ? selectedBed.value.id : null
  } catch (e) {
    availableBeds.value = []
    selectedBed.value = null
    form.value.bedId = null
  }
}

function close() {
  emit('update:visible', false)
}

function onPatientTypePick(e) {
  form.value.patientType = patientTypeOptions[e.detail.value].value
}
function onAdmissionTypePick(e) {
  form.value.admissionType = admissionTypeOptions[e.detail.value].value
}
function onNursingLevelPick(e) {
  const nextLevel = nursingLevelOptions[e.detail.value].value
  form.value.nursingLevel = nextLevel
  if (nextLevel !== 'LEVEL_1') {
    form.value.ecgMonitoring = 0
    form.value.seriouslyIll = 0
    form.value.criticallyIll = 0
  }
}
async function onFormWardPick(e) {
  const w = wardList.value[e.detail.value]
  if (w) {
    form.value.wardId = w.id
    await loadAvailableBeds(w.id)
  }
}
function onBedPick(e) {
  selectedBed.value = availableBeds.value[e.detail.value] || null
  form.value.bedId = selectedBed.value ? selectedBed.value.id : null
}
function toggleTube(val) {
  const idx = selectedTubes.value.indexOf(val)
  if (idx >= 0) selectedTubes.value.splice(idx, 1)
  else selectedTubes.value.push(val)
}

function buildDrainageTubes() {
  const result = [...selectedTubes.value]
  const rawCustom = (customTubeInput.value || '').trim()
  if (rawCustom) {
    const labelToValue = new Map(drainageTubeOptions.map(o => [o.label, o.value]))
    const valueSet = new Set(drainageTubeOptions.map(o => o.value))
    rawCustom
      .split(/[,，、]+/)
      .map(s => s.trim())
      .filter(Boolean)
      .forEach(item => {
        const mapped = labelToValue.get(item) || (valueSet.has(item.toUpperCase()) ? item.toUpperCase() : item)
        if (!result.includes(mapped)) {
          result.push(mapped)
        }
      })
  }
  return result.join(',')
}

async function handleSave() {
  if (!form.value.hospitalNo.trim()) {
    uni.showToast({ title: '请输入住院号', icon: 'none' })
    return
  }
  if (!form.value.patientName.trim()) {
    uni.showToast({ title: '请输入病患姓名', icon: 'none' })
    return
  }
  if (!form.value.wardId || !form.value.bedId) {
    uni.showToast({ title: '请选择病区与空床位', icon: 'none' })
    return
  }
  const drainageTubesStr = buildDrainageTubes()
  if (drainageTubesStr.length > 128) {
    uni.showToast({ title: '留置管路内容过长，请精简', icon: 'none' })
    return
  }
  saving.value = true
  try {
    await createPatientApi({
      hospitalNo: form.value.hospitalNo.trim(),
      patientName: form.value.patientName.trim(),
      gender: form.value.gender,
      age: Number(form.value.age || 0),
      patientType: form.value.patientType,
      admissionType: form.value.admissionType,
      wardId: form.value.wardId,
      bedId: form.value.bedId,
      nursingLevel: form.value.nursingLevel,
      ecgMonitoring: isLevel1Nursing.value ? form.value.ecgMonitoring : 0,
      seriouslyIll: isLevel1Nursing.value ? form.value.seriouslyIll : 0,
      criticallyIll: isLevel1Nursing.value ? form.value.criticallyIll : 0,
      needIoRecord: form.value.needIoRecordBool ? 1 : 0,
      drainageTubes: drainageTubesStr,
      admissionDate: form.value.admissionDate,
      diagnosis: (form.value.diagnosis || '').trim()
    })
    uni.showToast({ title: '病患建档成功', icon: 'success' })
    close()
    emit('saved', { wardId: form.value.wardId })
  } catch (e) {
    console.error('建档失败', e)
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.pcm-mask {
  position: fixed;
  left: 0; right: 0; top: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24rpx;
  box-sizing: border-box;
}
.pcm-box {
  width: 100%;
  max-height: 86vh;
  background: #ffffff;
  border-radius: 22rpx;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.pcm-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 26rpx 30rpx;
  border-bottom: 1rpx solid #f0f0f0;
}
.pcm-title { font-size: 32rpx; font-weight: bold; color: #1f2329; }
.pcm-close { font-size: 34rpx; color: #8c8c8c; padding: 6rpx 10rpx; }
.pcm-scroll {
  flex: 1;
  max-height: 66vh;
  padding: 24rpx 28rpx;
  box-sizing: border-box;
}
.pcm-row-2 { display: flex; align-items: flex-start; }
.flex-1 { flex: 1; min-width: 0; }
.ml-16 { margin-left: 16rpx; }
.mt-16 { margin-top: 20rpx; }
.pcm-label { display: block; font-size: 24rpx; color: #595959; margin-bottom: 8rpx; font-weight: 500; }
.pcm-input {
  width: 100%; height: 78rpx; line-height: 78rpx;
  background: #fafafa; border: 1rpx solid #d9d9d9; border-radius: 10rpx;
  padding: 0 18rpx; font-size: 26rpx; box-sizing: border-box;
}
.pcm-picker {
  height: 78rpx; padding: 0 18rpx;
  background: #fafafa; border: 1rpx solid #d9d9d9; border-radius: 10rpx;
  display: flex; align-items: center; justify-content: space-between; font-size: 26rpx;
}
.pcm-ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pcm-placeholder { color: #bfbfbf; }
.pcm-arrow { color: #bfbfbf; font-size: 20rpx; margin-left: 8rpx; }
.pcm-gender-row { display: flex; gap: 12rpx; }
.pcm-gender-btn {
  flex: 1; height: 78rpx; line-height: 78rpx; text-align: center;
  border: 1rpx solid #d9d9d9; border-radius: 10rpx; font-size: 26rpx; color: #595959; background: #fafafa;
}
.pcm-gender-btn.active { border-color: #1677ff; background: #e6f4ff; color: #1677ff; font-weight: bold; }
.pcm-stepper { display: flex; align-items: center; height: 78rpx; border: 1rpx solid #d9d9d9; border-radius: 10rpx; overflow: hidden; }
.pcm-step-btn { width: 64rpx; height: 78rpx; line-height: 78rpx; text-align: center; background: #f5f5f5; font-size: 32rpx; }
.pcm-age-input { flex: 1; text-align: center; font-size: 28rpx; height: 78rpx; }
.pcm-switch-row { display: flex; align-items: center; gap: 10rpx; height: 78rpx; }
.pcm-sw-text { font-size: 24rpx; color: #8c8c8c; }
.pcm-sw-text.active { color: #1677ff; font-weight: bold; }
.pcm-tubes-row { display: flex; flex-wrap: wrap; gap: 12rpx; }
.pcm-tube-chip {
  padding: 12rpx 22rpx; border-radius: 28rpx; font-size: 24rpx;
  background: #f5f5f5; border: 1rpx solid #d9d9d9; color: #595959;
}
.pcm-tube-chip.active { background: #e6f4ff; border-color: #1677ff; color: #1677ff; font-weight: bold; }
.pcm-custom-tube-wrap { margin-top: 14rpx; }
.pcm-level1 {
  padding: 20rpx 20rpx 22rpx;
  background: linear-gradient(180deg, #f5f9ff 0%, #f9fbfe 100%);
  border: 1rpx solid #e8effc;
  border-radius: 16rpx;
  animation: pcmLevel1In 0.22s ease-out;
}
@keyframes pcmLevel1In {
  from { opacity: 0; transform: translateY(-10rpx); }
  to { opacity: 1; transform: translateY(0); }
}
.pcm-level1-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16rpx;
}
.pcm-level1-title {
  display: flex;
  align-items: center;
  font-size: 25rpx;
  font-weight: bold;
  color: #1f2329;
}
.pcm-level1-mark {
  width: 6rpx;
  height: 26rpx;
  margin-right: 12rpx;
  border-radius: 3rpx;
  background: linear-gradient(180deg, #4d9bff 0%, #1677ff 100%);
}
.pcm-level1-tip { font-size: 21rpx; color: #8fa4bf; }
.pcm-level1-list { display: flex; flex-direction: column; gap: 12rpx; }
.pcm-flag {
  height: 92rpx;
  padding: 0 16rpx 0 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #ffffff;
  border: 1rpx solid #eaeff7;
  border-radius: 12rpx;
}
.pcm-flag-name { font-size: 26rpx; font-weight: 500; color: #1f2329; }

/* 分段选择器：滑块 + 语义色 */
.pcm-seg {
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  height: 64rpx;
  padding: 6rpx;
  border-radius: 32rpx;
  background: #eef1f6;
}
.pcm-seg-2 { width: 180rpx; }
.pcm-seg-3 { width: 330rpx; }
.pcm-seg-thumb {
  position: absolute;
  left: 6rpx;
  top: 6rpx;
  height: 52rpx;
  border-radius: 26rpx;
  background: #ffffff;
  border: 1rpx solid transparent;
  box-shadow: 0 1rpx 4rpx rgba(23, 43, 77, 0.12);
  transition: transform 0.22s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.18s, border-color 0.18s;
}
.pcm-seg-2 .pcm-seg-thumb { width: 84rpx; }
.pcm-seg-3 .pcm-seg-thumb { width: 106rpx; }
.pos-2 .pcm-seg-thumb { transform: translateX(100%); }
.pos-3 .pcm-seg-thumb { transform: translateX(200%); }
.pcm-seg-thumb.tone-info {
  background: #e8f1ff;
  border-color: #b9d6ff;
  box-shadow: 0 1rpx 3rpx rgba(22, 119, 255, 0.14);
}
.pcm-seg-thumb.tone-warn {
  background: #fff4e6;
  border-color: #ffd591;
  box-shadow: 0 1rpx 3rpx rgba(250, 140, 22, 0.14);
}
.pcm-seg-thumb.tone-danger {
  background: #fff1f0;
  border-color: #ffb3b3;
  box-shadow: 0 1rpx 3rpx rgba(255, 77, 79, 0.16);
}
.pcm-seg-opt {
  position: relative;
  z-index: 1;
  flex: 1;
  height: 52rpx;
  line-height: 52rpx;
  text-align: center;
  font-size: 23rpx;
  color: #6b7280;
  transition: color 0.18s;
}
.pcm-seg-opt.is-on { font-weight: bold; color: #1f2329; }
.pcm-seg-opt.is-on.tone-info { color: #1677ff; }
.pcm-seg-opt.is-on.tone-warn { color: #d46b08; }
.pcm-seg-opt.is-on.tone-danger { color: #cf1322; }
.pcm-textarea {
  width: 100%; height: 140rpx; padding: 16rpx;
  background: #fafafa; border: 1rpx solid #d9d9d9; border-radius: 10rpx;
  font-size: 26rpx; box-sizing: border-box;
}
.pcm-footer {
  display: flex; gap: 20rpx; padding: 20rpx 28rpx 28rpx; border-top: 1rpx solid #f0f0f0;
}
.pcm-btn { flex: 1; height: 84rpx; line-height: 84rpx; border-radius: 42rpx; font-size: 28rpx; font-weight: bold; margin: 0; }
.pcm-btn.cancel { background: #f5f5f5; color: #595959; }
.pcm-btn.confirm { background: #1677ff; color: #ffffff; }
</style>
