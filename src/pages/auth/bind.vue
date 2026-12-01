<template>
  <view class="container">
    <view class="header">
      <view class="logo-box">🏥</view>
      <text class="title">身份绑定与核验</text>
      <text class="subtitle">出入量记录助手需严格核实真实身份后使用</text>
    </view>

    <!-- 角色类型切换选项卡 -->
    <view class="tab-card">
      <view 
        :class="['tab-item', activeTab === 'nurse' ? 'active' : '']"
        @tap="activeTab = 'nurse'"
      >
        👩‍⚕️ 医护人员绑定
      </view>
      <view 
        :class="['tab-item', activeTab === 'patient' ? 'active' : '']"
        @tap="activeTab = 'patient'"
      >
        🛏️ 患者/家属绑定
      </view>
    </view>

    <!-- 医护人员绑定表单 -->
    <view class="form-card" v-if="activeTab === 'nurse'">
      <view class="form-desc">
        请选择您所在的医疗机构与科室，并输入分配的 <text class="highlight">医护工号</text>。
      </view>

      <!-- 医院筛选（超过5家自动支持关键词搜索弹窗） -->
      <view class="input-group">
        <text class="label">所属医院 *</text>
        <view v-if="hospitalList.length > 5" class="picker-input" @tap="openHospitalSearchModal">
          <text>{{ selectedHospital?.hospitalName || '点击搜索并选择所在医院' }}</text>
          <text class="arrow">🔍</text>
        </view>
        <picker v-else :range="hospitalList" range-key="hospitalName" @change="onHospitalPick">
          <view class="picker-input">
            {{ selectedHospital?.hospitalName || '点击选择所在医院' }}
            <text class="arrow">▼</text>
          </view>
        </picker>
      </view>

      <!-- 科室下拉筛选 -->
      <view class="input-group">
        <text class="label">所属科室 *</text>
        <picker :range="currentDeptList" range-key="deptName" @change="onDeptPick">
          <view class="picker-input">
            {{ selectedDept?.deptName || (currentDeptList.length > 0 ? '点击选择所在科室' : '该院暂无科室') }}
            <text class="arrow">▼</text>
          </view>
        </picker>
      </view>

      <!-- 工号输入 -->
      <view class="input-group">
        <text class="label">医护工号 *</text>
        <input 
          class="input" 
          type="text" 
          maxlength="20" 
          v-model="nurseForm.jobNumber" 
          placeholder="请输入您的工号（如 004393 或 YH138）" 
          placeholder-class="input-placeholder"
        />
      </view>

      <view class="preset-tip" v-if="showDemo">
        <text class="p-title">💡 提示：系统预置演示工号</text>
        <text class="p-item" @tap="fillDemoNurse('100001')">• 护士长工号：100001 (张洁护士长，拥有全部管理权限)</text>
        <text class="p-item" @tap="fillDemoNurse('100002')">• 护士工号：100002 (李丽护士，负责01床)</text>
        <text class="p-item" @tap="fillDemoNurse('100003')">• 护士工号：100003 (王芳护士，负责02床)</text>
      </view>

      <button class="submit-btn" type="primary" :loading="loading" @tap="handleNurseBind">
        核验工号并绑定
      </button>
    </view>

    <!-- 患者/家属绑定表单 -->
    <view class="form-card" v-if="activeTab === 'patient'">
      <view class="form-desc">
        请选择住院医院、病区与床位号，并核对腕带上的真实姓名与住院号（支持填完整号或后4位）。
      </view>

      <!-- 0. 所属医院 -->
      <view class="input-group">
        <text class="label">所在医院 *</text>
        <view v-if="hospitalList.length > 5" class="picker-input" @tap="openHospitalSearchModal('patient')">
          <text>{{ selectedPatientHospital?.hospitalName || '点击搜索并选择所在医院' }}</text>
          <text class="arrow">🔍</text>
        </view>
        <picker v-else :range="hospitalList" range-key="hospitalName" @change="onPatientHospitalPick">
          <view class="picker-input">
            {{ selectedPatientHospital?.hospitalName || '请选择住院医院' }}
            <text class="arrow">▼</text>
          </view>
        </picker>
      </view>

      <!-- 1. 所属楼宇/病区（脱敏列表） -->
      <view class="input-group">
        <text class="label">住在哪个病区 *</text>
        <picker :range="wardList" range-key="displayLabel" @change="onWardPick">
          <view class="picker-input">
            {{ selectedWardName || (wardList.length > 0 ? '请手动选择住院病区' : '请先选择所在医院') }}
            <text class="arrow">▼</text>
          </view>
        </picker>
      </view>

      <!-- 2. 床位号 (脱敏下拉选择，严禁暴露其他患者姓名) -->
      <view class="input-group">
        <text class="label">几号床 *</text>
        <picker :range="bedList" range-key="displayLabel" @change="onBedPick">
          <view class="picker-input">
            {{ selectedBedName || (bedList.length > 0 ? '点击下拉选择床位号' : '请先选择病区') }}
            <text class="arrow">▼</text>
          </view>
        </picker>
      </view>

      <!-- 3. 真实姓名 -->
      <view class="input-group">
        <text class="label">患者真实姓名 *</text>
        <input class="input" v-model="patientForm.patientName" placeholder="请填写住院登记的真实姓名" placeholder-class="input-placeholder" />
      </view>

      <!-- 4. 住院号 (完整号或后4位) -->
      <view class="input-group">
        <text class="label">住院号（完整号或后4位）*</text>
        <input class="input" v-model="patientForm.hospitalNo" placeholder="如：ZY202611001 或只填后4位 1001" placeholder-class="input-placeholder" />
      </view>

      <view class="bed-confirm">
        <text class="bc-label">🔒 隐私保护核验</text>
        <text class="bc-hint">系统将在后台严格比对您填写的医院、病区、床位、姓名与住院号（完整号/后4位），全部一致后方可绑定。</text>
      </view>

      <view class="preset-tip" v-if="showDemo">
        <text class="p-title">💡 提示：点击可快速填入后台在院病患测试</text>
        <text class="p-item" @tap="fillDemoPatient('李建国', 36, '1床', 'ZY202611001')">• 李建国：7#19B消化内科三病区 - 1床 (ZY202611001)</text>
        <text class="p-item" @tap="fillDemoPatient('王秀英', 36, '5床', 'ZY202611002')">• 王秀英：7#19B消化内科三病区 - 5床 (ZY202611002)</text>
        <text class="p-item" @tap="fillDemoPatient('新患者', 36, '6床', 'ZY202611003')">• 新患者：7#19B消化内科三病区 - 6床 (ZY202611003)</text>
      </view>

      <button class="submit-btn patient-btn" type="primary" :loading="loading" @tap="handlePatientBind">
        核验病患身份并登录
      </button>
    </view>

    <!-- 多租户医院搜索弹窗（医院数 > 5 时启用） -->
    <view class="hosp-modal-mask" v-if="showHospitalModal" @tap="showHospitalModal = false">
      <view class="hosp-modal" @tap.stop>
        <view class="hm-head">
          <text class="hm-title">选择所属医院</text>
          <text class="hm-close" @tap="showHospitalModal = false">✕</text>
        </view>
        <input
          class="hm-search"
          v-model="hospitalSearchKeyword"
          placeholder="输入医院名称关键词快速筛选..."
          placeholder-class="input-placeholder"
        />
        <scroll-view scroll-y class="hm-list">
          <view
            v-for="h in filteredHospitalList"
            :key="h.id"
            :class="['hm-item', selectedHospital?.id === h.id ? 'active' : '']"
            @tap="selectHospitalItem(h)"
          >
            <text>{{ h.hospitalName }}</text>
            <text v-if="selectedHospital?.id === h.id" class="hm-check">✓</text>
          </view>
          <view class="hm-empty" v-if="filteredHospitalList.length === 0">未找到匹配的医院</view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useUserStore } from '../../stores/user'
import { bindNurseApi, bindPatientApi } from '../../api/auth'
import { getHospitalsApi, getPublicWardsApi, getPublicBedsApi } from '../../api/dict'
import { syncRoleTabBar } from '../../utils/tabbar'
import { SHOW_DEMO } from '../../config'

const userStore = useUserStore()
// 演示数据只在显式开启时出现，生产环境不暴露示例患者
const showDemo = SHOW_DEMO
const activeTab = ref('nurse')
const loading = ref(false)
// 预留床头码扫码参数（hospitalId / wardId / bedId / bedNo）
const qrParams = ref({})

// 医院与科室字典
const hospitalList = ref([])
const currentDeptList = ref([])
const selectedHospital = ref(null)
const selectedDept = ref(null)
const selectedPatientHospital = ref(null)
const showHospitalModal = ref(false)
const hospitalSearchTarget = ref('nurse') // 'nurse' | 'patient'
const hospitalSearchKeyword = ref('')

const filteredHospitalList = computed(() => {
  const kw = (hospitalSearchKeyword.value || '').trim().toLowerCase()
  if (!kw) return hospitalList.value
  return hospitalList.value.filter(h => (h.hospitalName || '').toLowerCase().includes(kw))
})

function openHospitalSearchModal(target = 'nurse') {
  hospitalSearchTarget.value = target
  hospitalSearchKeyword.value = ''
  showHospitalModal.value = true
}

async function selectHospitalItem(h) {
  if (!h) return
  showHospitalModal.value = false
  if (hospitalSearchTarget.value === 'patient') {
    await applyPatientHospital(h)
    return
  }
  selectedHospital.value = h
  nurseForm.value.hospitalId = h.id
  currentDeptList.value = h.departments || []
  if (currentDeptList.value.length > 0) {
    selectedDept.value = currentDeptList.value[0]
    nurseForm.value.deptId = selectedDept.value.id
  } else {
    selectedDept.value = null
    nurseForm.value.deptId = null
  }
}

const nurseForm = ref({
  jobNumber: '',
  hospitalId: null,
  deptId: null
})

const patientForm = ref({
  hospitalId: null,
  patientName: '',
  wardId: null,
  bedNo: '',
  bedId: null,
  hospitalNo: ''
})

const wardList = ref([])
const selectedWardName = ref('')
const bedList = ref([])
const selectedBedName = ref('')
const selectedBed = ref(null)

async function applyPatientHospital(h) {
  if (!h) return
  selectedPatientHospital.value = h
  patientForm.value.hospitalId = h.id
  patientForm.value.wardId = null
  selectedWardName.value = ''
  bedList.value = []
  patientForm.value.bedNo = ''
  patientForm.value.bedId = null
  selectedBedName.value = ''
  selectedBed.value = null
  await loadWards(h.id)
}

async function onPatientHospitalPick(e) {
  const h = hospitalList.value[e.detail.value]
  if (h) {
    await applyPatientHospital(h)
  }
}

async function loadDicts() {
  try {
    const list = await getHospitalsApi()
    hospitalList.value = list || []
    if (hospitalList.value.length > 0) {
      selectedHospital.value = hospitalList.value[0]
      nurseForm.value.hospitalId = selectedHospital.value.id
      currentDeptList.value = selectedHospital.value.departments || []
      if (currentDeptList.value.length > 0) {
        selectedDept.value = currentDeptList.value[0]
        nurseForm.value.deptId = selectedDept.value.id
      }
      // 若携带床头二维码 hospitalId，则优先匹配；否则单医院场景自动选中第一家便于选择病区
      const qrHospId = qrParams.value.hospitalId
      const targetPatientHosp = qrHospId
        ? hospitalList.value.find(h => String(h.id) === String(qrHospId))
        : (hospitalList.value.length === 1 ? hospitalList.value[0] : null)
      if (targetPatientHosp) {
        await applyPatientHospital(targetPatientHosp)
        // 如果扫码带了 wardId / bedId，自动回填
        if (qrParams.value.wardId) {
          const targetWard = wardList.value.find(w => String(w.id) === String(qrParams.value.wardId))
          if (targetWard) {
            patientForm.value.wardId = targetWard.id
            selectedWardName.value = targetWard.displayLabel
            await loadBedsForWard(targetWard.id)
            if (qrParams.value.bedId || qrParams.value.bedNo) {
              const targetBed = bedList.value.find(b =>
                (qrParams.value.bedId && String(b.id) === String(qrParams.value.bedId)) ||
                (qrParams.value.bedNo && b.bedNo === qrParams.value.bedNo)
              )
              if (targetBed) {
                patientForm.value.bedNo = targetBed.bedNo
                patientForm.value.bedId = targetBed.id
                selectedBedName.value = targetBed.displayLabel
                selectedBed.value = targetBed
              }
            }
          }
        }
      }
    }
  } catch (e) {
    console.error('加载医院科室字典异常:', e)
  }
}

function onHospitalPick(e) {
  const idx = e.detail.value
  const h = hospitalList.value[idx]
  if (h) {
    selectedHospital.value = h
    nurseForm.value.hospitalId = h.id
    currentDeptList.value = h.departments || []
    if (currentDeptList.value.length > 0) {
      selectedDept.value = currentDeptList.value[0]
      nurseForm.value.deptId = selectedDept.value.id
    } else {
      selectedDept.value = null
      nurseForm.value.deptId = null
    }
  }
}

function onDeptPick(e) {
  const idx = e.detail.value
  const d = currentDeptList.value[idx]
  if (d) {
    selectedDept.value = d
    nurseForm.value.deptId = d.id
  }
}

function fillDemoNurse(jobNo) {
  nurseForm.value.jobNumber = jobNo
}

async function loadWards(hospitalId) {
  if (!hospitalId) {
    wardList.value = []
    return
  }
  try {
    // T2-01: 调用脱敏公开病区接口，严禁绕过多租户拉全平台病区
    const list = await getPublicWardsApi(hospitalId)
    wardList.value = (list || []).map(w => ({
      ...w,
      displayLabel: `${w.wardName}${w.building ? ' (' + w.building + ')' : ''}`
    }))
  } catch (e) {
    console.error('加载病区失败', e)
    uni.showToast({ title: '病区列表加载失败，请重试', icon: 'none' })
  }
}

async function loadBedsForWard(wardId) {
  try {
    // T2-01: 调用脱敏公开床位接口，仅返回房间号与床位号，绝不泄露在院患者真实姓名
    const beds = await getPublicBedsApi(wardId)
    bedList.value = (beds || []).map(b => ({
      id: b.id,
      bedNo: b.bedNo,
      roomNo: b.roomNo,
      displayLabel: `${b.roomNo ? b.roomNo + ' · ' : ''}${b.bedNo}`
    }))
    // 换病区后清空已选床位，强制重新确认
    patientForm.value.bedNo = ''
    patientForm.value.bedId = null
    selectedBedName.value = ''
    selectedBed.value = null
  } catch (e) {
    console.error('加载床位失败:', e)
    bedList.value = []
    patientForm.value.bedNo = ''
    patientForm.value.bedId = null
    selectedBedName.value = ''
    selectedBed.value = null
    uni.showToast({ title: '床位加载失败，请重新选择病区', icon: 'none' })
  }
}

async function onWardPick(e) {
  const idx = e.detail.value
  const item = wardList.value[idx]
  if (item) {
    patientForm.value.wardId = item.id
    selectedWardName.value = item.displayLabel
    await loadBedsForWard(item.id)
  }
}

function onBedPick(e) {
  const idx = e.detail.value
  const b = bedList.value[idx]
  if (b) {
    patientForm.value.bedNo = b.bedNo
    patientForm.value.bedId = b.id
    selectedBedName.value = b.displayLabel
    selectedBed.value = b
  }
}

async function fillDemoPatient(name, wardId, bedNo, hospitalNo) {
  patientForm.value.patientName = name
  patientForm.value.hospitalNo = hospitalNo
  if (!patientForm.value.hospitalId && hospitalList.value.length > 0) {
    await applyPatientHospital(hospitalList.value[0])
  }

  // 1. 匹配病区
  const targetWard = wardList.value.find(w => w.id === wardId || w.wardName.includes('7#19B'))
  if (targetWard) {
    patientForm.value.wardId = targetWard.id
    selectedWardName.value = targetWard.displayLabel
    await loadBedsForWard(targetWard.id)
  }

  // 2. 匹配床位
  const targetBed = bedList.value.find(b => b.bedNo === bedNo || b.bedNo.replace('床', '') === bedNo.replace('床', ''))
  if (targetBed) {
    patientForm.value.bedNo = targetBed.bedNo
    patientForm.value.bedId = targetBed.id
    selectedBedName.value = targetBed.displayLabel
    selectedBed.value = targetBed
  } else {
    patientForm.value.bedNo = bedNo
    selectedBedName.value = bedNo
  }
}

async function handleNurseBind() {
  const jobNo = (nurseForm.value.jobNumber || '').trim()
  if (!jobNo || !/^[A-Za-z0-9_-]{2,20}$/.test(jobNo)) {
    uni.showToast({ title: '请输入有效的医护工号', icon: 'none' })
    return
  }

  loading.value = true
  try {
    const res = await bindNurseApi({
      jobNumber: nurseForm.value.jobNumber,
      hospitalId: nurseForm.value.hospitalId,
      deptId: nurseForm.value.deptId
    })
    userStore.setLoginData(res)
    syncRoleTabBar()
    uni.showToast({ title: '身份绑定成功', icon: 'success' })
    setTimeout(() => {
      uni.switchTab({ url: '/pages/index/index' })
    }, 1000)
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

async function handlePatientBind() {
  if (!patientForm.value.hospitalId) {
    uni.showToast({ title: '请选择所在医院', icon: 'none' })
    return
  }
  if (!patientForm.value.wardId) {
    uni.showToast({ title: '请选择所属楼宇/病区', icon: 'none' })
    return
  }
  if (!patientForm.value.bedNo || !patientForm.value.bedNo.trim() || !patientForm.value.bedId) {
    uni.showToast({ title: '请选择床位号', icon: 'none' })
    return
  }
  if (!patientForm.value.patientName.trim()) {
    uni.showToast({ title: '请输入真实姓名', icon: 'none' })
    return
  }
  const hospNo = (patientForm.value.hospitalNo || '').trim()
  if (hospNo.length < 4) {
    uni.showToast({ title: '请输入完整住院号或至少后4位', icon: 'none' })
    return
  }

  doPatientBind()
}

async function doPatientBind() {
  loading.value = true
  try {
    const res = await bindPatientApi({
      hospitalId: patientForm.value.hospitalId,
      patientName: patientForm.value.patientName.trim(),
      wardId: patientForm.value.wardId,
      bedNo: patientForm.value.bedNo.trim(),
      bedId: patientForm.value.bedId,
      hospitalNo: patientForm.value.hospitalNo.trim()
    })
    userStore.setLoginData(res)
    syncRoleTabBar()
    uni.showToast({ title: '身份核验通过，登录成功', icon: 'success' })
    setTimeout(() => {
      uni.switchTab({ url: '/pages/patient-view/home' })
    }, 1000)
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

onLoad((options) => {
  if (options && (options.hospitalId || options.wardId || options.bedId || options.tab === 'patient')) {
    activeTab.value = 'patient'
    qrParams.value = {
      hospitalId: options.hospitalId,
      wardId: options.wardId,
      bedId: options.bedId,
      bedNo: options.bedNo ? decodeURIComponent(options.bedNo) : ''
    }
  }
})

onMounted(async () => {
  loadDicts()
  if (!userStore.token) {
    try {
      await userStore.loginWithWechat()
    } catch (e) {
      console.error('绑定页静默获取微信登录凭证异常:', e)
    }
  }
})
</script>

<style>
.container {
  min-height: 100vh;
  background-color: #f5f7fa;
  padding: 40rpx 30rpx;
  box-sizing: border-box;
}

.header {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 40rpx;
}

.logo-box {
  font-size: 80rpx;
  margin-bottom: 16rpx;
}

.title {
  font-size: 40rpx;
  font-weight: bold;
  color: #1a1a1a;
  margin-bottom: 12rpx;
}

.subtitle {
  font-size: 24rpx;
  color: #8c8c8c;
}

.tab-card {
  display: flex;
  background-color: #e6f4ff;
  border-radius: 16rpx;
  padding: 8rpx;
  margin-bottom: 30rpx;
}

.tab-item {
  flex: 1;
  text-align: center;
  padding: 20rpx 0;
  font-size: 28rpx;
  color: #595959;
  border-radius: 12rpx;
  font-weight: 500;
  transition: all 0.3s;
}

.tab-item.active {
  background-color: #1677ff;
  color: #ffffff;
  box-shadow: 0 4rpx 12rpx rgba(22, 119, 255, 0.2);
}

.form-card {
  background-color: #ffffff;
  border-radius: 20rpx;
  padding: 40rpx 30rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.form-desc {
  font-size: 26rpx;
  color: #595959;
  line-height: 1.6;
  margin-bottom: 36rpx;
}

.highlight {
  color: #1677ff;
  font-weight: bold;
}

.input-group {
  margin-bottom: 30rpx;
}

.label {
  display: block;
  font-size: 26rpx;
  font-weight: 500;
  color: #262626;
  margin-bottom: 12rpx;
}

.input {
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  background-color: #fafafa;
  border: 2rpx solid #d9d9d9;
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
  color: #333333;
  box-sizing: border-box;
}

.input-placeholder {
  color: #bfbfbf;
  line-height: 88rpx;
  font-size: 28rpx;
}

.picker-input {
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  background-color: #fafafa;
  border: 2rpx solid #d9d9d9;
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
  color: #333333;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-sizing: border-box;
}

.arrow {
  color: #bfbfbf;
  font-size: 22rpx;
}

.bed-confirm {
  background: #f0f7ff;
  border: 2rpx solid #91caff;
  border-radius: 12rpx;
  padding: 20rpx 24rpx;
  margin-bottom: 30rpx;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.bc-label {
  font-size: 24rpx;
  color: #0958d9;
}

.bc-val {
  font-size: 32rpx;
  font-weight: bold;
  color: #1f2329;
}

.bc-hint {
  font-size: 24rpx;
  color: #d46b08;
}

.preset-tip {
  background-color: #f6ffed;
  border: 2rpx dashed #b7eb8f;
  border-radius: 12rpx;
  padding: 20rpx;
  margin: 30rpx 0;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.p-title {
  font-size: 24rpx;
  font-weight: bold;
  color: #52c41a;
}

.p-item {
  font-size: 22rpx;
  color: #389e0d;
}

.submit-btn {
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  background-color: #1677ff;
  border-radius: 44rpx;
  font-size: 30rpx;
  font-weight: bold;
  margin-top: 20rpx;
}

.patient-btn {
  background-color: #52c41a;
}

.hosp-modal-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 999;
  display: flex;
  align-items: flex-end;
}
.hosp-modal {
  width: 100%;
  background: #ffffff;
  border-radius: 24rpx 24rpx 0 0;
  padding: 28rpx 30rpx 44rpx;
  box-sizing: border-box;
}
.hm-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}
.hm-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #1f2329;
}
.hm-close {
  font-size: 34rpx;
  color: #8c8c8c;
  padding: 8rpx;
}
.hm-search {
  width: 100%;
  height: 80rpx;
  background: #f5f7fa;
  border: 1rpx solid #d9d9d9;
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
  box-sizing: border-box;
  margin-bottom: 16rpx;
}
.hm-list {
  max-height: 520rpx;
}
.hm-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx 16rpx;
  border-bottom: 1rpx solid #f0f0f0;
  font-size: 28rpx;
  color: #262626;
}
.hm-item.active {
  color: #1677ff;
  font-weight: bold;
  background: #f0f7ff;
}
.hm-check {
  color: #1677ff;
}
.hm-empty {
  text-align: center;
  color: #8c8c8c;
  padding: 40rpx 0;
  font-size: 26rpx;
}
</style>
