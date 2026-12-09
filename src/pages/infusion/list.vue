<template>
  <view class="infusion-list-container">
    <!-- 顶部状态摘要卡片与快捷操作栏 -->
    <view class="summary-card">
      <view class="summary-item">
        <text class="num highlight">{{ activeList.length }}</text>
        <text class="label">正在补液</text>
      </view>
      <view class="summary-item">
        <text class="num timeout">{{ timeoutCount }}</text>
        <text class="label">超时未拔针</text>
      </view>
      <view class="summary-item">
        <text class="num">{{ todayCompletedList.length }}</text>
        <text class="label">今日已结束</text>
      </view>
    </view>

    <!-- 顶部操作条：直接在当前页登记补液 -->
    <view class="top-action-bar">
      <view class="ward-title">
        <text class="ward-tag">病区</text>
        <text class="ward-name">{{ userStore.userInfo?.wardName || '当前病区' }}</text>
      </view>
      <button class="quick-add-btn" @tap="openAddModal">
        <AppIcon name="plus" :size="26" color="#FFFFFF" />
        <text>登记补液</text>
      </button>
    </view>

    <!-- 超时红条：停在页面上也能第一时间发现 -->
    <view class="timeout-banner" v-if="timeoutCount > 0">
      <AppIcon name="alert-triangle" :size="28" color="#FA5151" />
      <text class="tb-text">{{ timeoutCount }} 例补液已超过预计拔针时间</text>
    </view>

    <!-- 列表分段切换 -->
    <view class="tab-segment">
      <view
        :class="['tab-item', currentTab === 'active' ? 'active' : '']"
        @tap="currentTab = 'active'"
      >
        正在补液 ({{ activeList.length }})
      </view>
      <view
        :class="['tab-item', currentTab === 'history' ? 'active' : '']"
        @tap="currentTab = 'history'"
      >
        已结束记录 ({{ todayCompletedList.length }})
      </view>
    </view>

    <!-- 1. 正在滴注列表 -->
    <StateView
      v-if="loadState === 'loading' && activeList.length === 0"
      state="loading"
      :skeleton-rows="3"
    />
    <StateView
      v-else-if="loadState === 'error'"
      state="error"
      title="补液数据加载失败"
      desc="请检查网络后重试，页面不会丢失已有记录"
      @retry="loadData"
    />

    <view class="infusion-cards" v-else-if="currentTab === 'active'">
      <view
        v-for="item in decoratedActiveList"
        :key="item.id"
        :class="['card', item.isTimeout ? 'is-timeout' : (item.remainingMinutes <= 15 ? 'is-warn' : '')]"
      >
        <view class="card-head">
          <view class="bed-patient">
            <text class="bed-badge">{{ item.bedNo }}</text>
            <text class="patient-name">{{ item.patientName }}</text>
          </view>
          <view class="status-pill" :class="item.isTimeout ? 'pill-timeout' : (item.remainingMinutes <= 15 ? 'pill-warn' : 'pill-normal')">
            {{ item.isTimeout ? `超时 ${formatMinutesHM(item.remainingMinutes)}` : `剩 ${formatMinutesHM(item.remainingMinutes)}` }}
          </view>
        </view>

        <view class="card-content">
          <!-- 补液药物：每种药独立成块，避免挤在一条长文本里看错 -->
          <view class="drug-block">
            <view class="drug-block-head">
              <text class="drug-block-label">补液药物</text>
              <text class="usage-tag">{{ item.usageType }}</text>
            </view>
            <view class="drug-rows" v-if="drugsOf(item).length">
              <view class="drug-row" v-for="(d, i) in drugsOf(item)" :key="i">
                <text class="drug-index">{{ i + 1 }}</text>
                <view class="drug-main">
                  <text class="drug-name">{{ d.name }}</text>
                  <text class="drug-spec" v-if="d.spec">{{ d.spec }}</text>
                  <text class="drug-dose" v-if="d.dose">{{ d.dose }}{{ d.unit || '' }}</text>
                </view>
                <text class="drug-alert" v-if="d.highAlert === 1">高警示</text>
              </view>
            </view>
            <text class="drug-fallback" v-else>{{ item.remark || '静脉滴注' }}</text>
            <text class="drug-note" v-if="drugNote(item)">备注：{{ drugNote(item) }}</text>
          </view>

          <view class="meta-row meta-split">
            <view class="meta-pair">
              <text class="meta-label">计划容量:</text>
              <text class="meta-val font-bold">{{ item.capacity }} ml</text>
            </view>
            <text class="nurse-label">经办: {{ item.nurseName }}</text>
          </view>

          <view class="meta-row">
            <text class="meta-label">补液时间:</text>
            <text class="meta-val">
              {{ item.startTime?.substring(11, 16) }} 开始 ~ 预计 {{ item.estimatedEndTime?.substring(11, 16) }} 拔针
            </text>
          </view>

          <!-- 进度条 -->
          <view class="progress-box">
            <progress
              :percent="item.progressPercent"
              :color="item.isTimeout ? '#ff4d4f' : (item.remainingMinutes <= 15 ? '#faad14' : '#1677ff')"
              stroke-width="6"
              border-radius="4"
            />
          </view>

          <!-- 凭据照片预览 -->
          <view class="thumb-previews" v-if="item.imageUrls && item.imageUrls.length > 0">
            <block v-for="(img, idx) in item.imageUrls" :key="idx">
              <image
                v-if="typeof img === 'string' && img.startsWith('http')"
                :src="img"
                mode="aspectFill"
                class="thumb-img"
                @tap="previewImg(img, item.imageUrls)"
              />
            </block>
          </view>
          <!-- F13 巡视状态摘要（点击可查看历次巡视明细与异常原因） -->
          <view
            class="patrol-strip"
            :class="{ abnormal: item.lastPatrolStatus === 'ABNORMAL', due: item.needPatrol && item.lastPatrolStatus !== 'ABNORMAL' }"
            @tap="openPatrolHistoryModal(item)"
          >
            <view class="patrol-strip-main">
              <text v-if="item.lastPatrolStatus === 'ABNORMAL'" class="patrol-strip-err">
                上次巡视异常 · 已巡视 {{ item.patrolCount || 0 }} 次
              </text>
              <text v-else-if="item.needPatrol" class="patrol-strip-warn">
                待巡视（已逾 {{ formatMinutesHM(item.minutesSinceLastPatrol) }}）
              </text>
              <text v-else-if="item.patrolCount > 0" class="patrol-strip-ok">
                已巡视 {{ item.patrolCount }} 次 · {{ formatMinutesHM(item.minutesSinceLastPatrol || 0) }}前正常
              </text>
              <text v-else class="patrol-strip-muted">尚未巡视打卡</text>
            </view>
            <text class="patrol-strip-link" v-if="item.patrolCount > 0">查看明细 ›</text>
          </view>
        </view>

        <view class="card-actions">
          <button class="action-btn patrol-btn" @tap="openPatrolModal(item)">
            巡视打卡
          </button>
          <button class="action-btn end-btn" @tap="openEndModal(item)">
            拔针确认
          </button>
        </view>
      </view>

      <!-- 空状态：提供直接登记按钮 -->
      <view class="empty-box" v-if="decoratedActiveList.length === 0">
        <view class="empty-icon-wrap">
          <AppIcon name="droplet" :size="48" color="#2B6DE5" />
        </view>
        <text class="empty-title">当前病区暂无正在补液的患者</text>
        <button class="empty-add-btn" @tap="openAddModal">
          ＋ 立即登记患者补液
        </button>
      </view>
    </view>

    <!-- 2. 已结束记录列表 -->
    <view class="infusion-cards" v-else>
      <view class="card completed-card" v-for="item in todayCompletedList" :key="item.id">
        <view class="card-head">
          <view class="bed-patient">
            <text class="bed-badge gray">{{ item.bedNo }}</text>
            <text class="patient-name">{{ item.patientName }}</text>
          </view>
          <text class="status-done">已结束</text>
        </view>
        <view class="card-content">
          <!-- 补的什么液：每种药独立成块 -->
          <view class="drug-block">
            <view class="drug-block-head">
              <text class="drug-block-label">补液药物</text>
              <text class="usage-tag">{{ item.usageType }}</text>
            </view>
            <view class="drug-rows" v-if="drugsOf(item).length">
              <view class="drug-row" v-for="(d, i) in drugsOf(item)" :key="i">
                <text class="drug-index">{{ i + 1 }}</text>
                <view class="drug-main">
                  <text class="drug-name">{{ d.name }}</text>
                  <text class="drug-spec" v-if="d.spec">{{ d.spec }}</text>
                  <text class="drug-dose" v-if="d.dose">{{ d.dose }}{{ d.unit || '' }}</text>
                </view>
                <text class="drug-alert" v-if="d.highAlert === 1">高警示</text>
              </view>
            </view>
            <text class="drug-fallback" v-else>{{ item.remark || (item.usageType + ' 静滴补液') }}</text>
            <text class="drug-note" v-if="drugNote(item)">备注：{{ drugNote(item) }}</text>
          </view>

          <view class="meta-row">
            <text class="meta-label">滴入容量:</text>
            <text class="meta-val font-bold text-success">{{ item.actualIntakeAmount || item.capacity }} ml</text>
            <text class="sub-plan">(原计划 {{ item.capacity }}ml)</text>
          </view>

          <!-- 补液时间与滴注耗时 -->
          <view class="meta-row">
            <text class="meta-label">补液时间:</text>
            <text class="meta-val time-range">
              {{ item.startTime?.substring(11, 16) || '—' }} 开始 ~ {{ item.actualEndTime?.substring(11, 16) || item.estimatedEndTime?.substring(11, 16) || '—' }} 拔针
            </text>
          </view>

          <view class="meta-row nurse-row">
            <text class="nurse-label">经办护士: {{ item.nurseName || '当班护士' }}</text>
            <text class="nurse-label">拔针护士: {{ item.endNurseName || '当班护士' }}</text>
          </view>

          <!-- 照片凭据 -->
          <view class="thumb-previews" v-if="item.imageUrls && item.imageUrls.length > 0">
            <block v-for="(img, idx) in item.imageUrls" :key="idx">
              <image
                v-if="typeof img === 'string' && img.startsWith('http')"
                :src="img"
                mode="aspectFill"
                class="thumb-img"
                @tap="previewImg(img, item.imageUrls)"
              />
            </block>
          </view>

          <!-- 已结束记录的巡视摘要 -->
          <view
            class="patrol-strip"
            :class="{ abnormal: item.lastPatrolStatus === 'ABNORMAL' }"
            v-if="item.patrolCount > 0"
            @tap="openPatrolHistoryModal(item)"
          >
            <view class="patrol-strip-main">
              <text v-if="item.lastPatrolStatus === 'ABNORMAL'" class="patrol-strip-err">
                共巡视 {{ item.patrolCount }} 次（含异常记录）
              </text>
              <text v-else class="patrol-strip-ok">
                共巡视 {{ item.patrolCount }} 次（全部正常）
              </text>
            </view>
            <text class="patrol-strip-link">查看明细 ›</text>
          </view>
        </view>
      </view>

      <view class="empty-box" v-if="todayCompletedList.length === 0">
        <text class="empty-title">今日暂无已结束的补液记录</text>
      </view>
    </view>

    <!-- 弹窗一：拔针确认弹窗 -->
    <view class="modal-mask" v-if="showEndModal" @tap.self="showEndModal = false">
      <view class="modal-box" @tap.stop>
        <view class="modal-title">拔针 / 补液结束确认</view>
        <view class="modal-patient-info">
          {{ currentEndingItem?.bedNo }} - {{ currentEndingItem?.patientName }} (原计划 {{ currentEndingItem?.capacity }}ml)
        </view>

        <view class="modal-form-item">
          <text class="modal-label">实际滴入容量 (ml):</text>
          <input
            type="number"
            class="modal-input"
            v-model="endAmount"
            placeholder="默认原计划容量"
          />
        </view>

        <view class="modal-form-item">
          <text class="modal-label">拔针情况:</text>
          <view class="modal-radio-group">
            <view class="radio-label" @tap.stop="endStatus = 'COMPLETED'">
              <radio value="COMPLETED" :checked="endStatus === 'COMPLETED'" color="#1677ff" /> 正常滴毕
            </view>
            <view class="radio-label" @tap.stop="endStatus = 'STOPPED'">
              <radio value="STOPPED" :checked="endStatus === 'STOPPED'" color="#1677ff" /> 提前拔针/中断
            </view>
          </view>
        </view>

        <!-- 提前拔针/中断：必须选择合规的拔针时间（不可早于扎针开始时间，也不可晚于当前时间） -->
        <view class="modal-form-item" v-if="endStatus === 'STOPPED'">
          <view class="end-time-head">
            <text class="modal-label">实际拔针时间:</text>
            <text class="end-start-tip" v-if="currentEndingItem?.startTime">
              扎针时间 {{ currentEndingItem.startTime.substring(5, 16) }}
            </text>
          </view>
          <view class="time-select-row">
            <view class="time-col">
              <picker
                mode="date"
                :value="endDateStr"
                :start="endMinDateStr"
                :end="endMaxDateStr"
                @change="onEndDateChange"
              >
                <view class="time-picker-val">{{ endDateStr }} ▾</view>
              </picker>
            </view>
            <view class="time-col">
              <picker
                mode="time"
                :value="endTimeStr"
                :start="endMinTimeStr"
                :end="endMaxTimeStr"
                @change="onEndTimeChange"
              >
                <view class="time-picker-val highlight">{{ endTimeStr }} ▾</view>
              </picker>
            </view>
          </view>
        </view>

        <view class="modal-form-item">
          <text class="modal-label">拔针备注 (选填):</text>
          <input class="modal-input" v-model="endRemark" placeholder="如穿刺部位正常、回血等" />
        </view>

        <view class="modal-btns">
          <button class="m-btn cancel" @tap="showEndModal = false">取消</button>
          <button class="m-btn confirm" :loading="ending" @tap="submitEnd">确认拔针</button>
        </view>
      </view>
    </view>

    <!-- 弹窗二：直接在本页添加补液记录（完全免跳转） -->
    <view class="modal-mask" v-if="showAddModal" @tap="showAddModal = false">
      <view class="modal-box add-modal-box" @tap.stop>
        <view class="modal-header">
          <text class="modal-title">登记患者补液</text>
          <view class="modal-close" @tap="showAddModal = false">
            <AppIcon name="close" :size="32" color="#999999" />
          </view>
        </view>

        <scroll-view scroll-y class="add-form-scroll">
          <!-- 1. 选择在床病患 -->
          <view class="modal-form-item">
            <view class="bed-select-head">
              <text class="modal-label required">第一步：选择在床患者 *</text>
              <view class="bed-selected-pill" v-if="selectedAddPatient">
                <text class="bed-selected-dot"></text>
                <text>已选 {{ selectedAddPatient.bedNo }} · {{ selectedAddPatient.patientName }}</text>
              </view>
              <text class="bed-count-tip" v-else-if="inBedPatients.length > 0">共 {{ inBedPatients.length }} 人</text>
            </view>
            <view class="bed-select-panel" v-if="inBedPatients.length > 0">
              <view class="bed-select-scroll">
                <view
                  v-for="p in inBedPatients"
                  :key="p.id"
                  :class="['bed-select-chip', addForm.patientId === p.id ? 'active' : '']"
                  @tap="selectPatient(p)"
                >
                  <view class="bed-check-mark" v-if="addForm.patientId === p.id">
                    <AppIcon name="check" :size="18" color="#FFFFFF" />
                  </view>
                  <text class="b-no">{{ p.bedNo }}</text>
                  <text class="b-name">{{ p.patientName }}</text>
                </view>
              </view>
            </view>
            <view class="bed-empty-box" v-else>
              <text class="bed-empty-title">当前病区暂无在床患者</text>
              <text class="bed-empty-desc">请先在病房工作台办理患者入科或刷新重试</text>
              <view class="bed-empty-refresh" @tap="loadData">刷新患者列表</view>
            </view>
          </view>

          <!-- 2. 补液药物：从字典选择 -->
          <view class="modal-form-item">
            <text class="modal-label required">补液药物 *</text>
            <DrugPicker v-model="addForm.drugs" :max="5" :route="addForm.usageType" />
          </view>

          <!-- 2.1 备注（可选） -->
          <view class="modal-form-item">
            <text class="modal-label">备注（可选）</text>
            <input
              class="modal-input"
              v-model="addForm.remark"
              placeholder="如: 静滴 40 滴/分"
            />
          </view>

          <!-- 3. 补液容量 -->
          <view class="modal-form-item">
            <text class="modal-label required">补液容量 (ml) *</text>
            <view class="chip-group">
              <view
                v-for="cap in [100, 250, 500, 1000]"
                :key="cap"
                :class="['val-chip', addForm.capacity === cap ? 'active' : '']"
                @tap="selectAddCapacity(cap)"
              >
                {{ cap }}ml
              </view>
              <view
                :class="['val-chip', isCustomCap ? 'active' : '']"
                @tap="isCustomCap = true"
              >
                自定义
              </view>
            </view>
            <input
              v-if="isCustomCap"
              type="number"
              class="modal-input mt-10"
              v-model="addForm.capacity"
              placeholder="输入毫升数"
              @input="calcAddEndTime"
            />
          </view>

          <!-- 4. 给药用法 -->
          <view class="modal-form-item">
            <text class="modal-label required">给药途径 / 用法 *</text>
            <view class="chip-group">
              <view
                v-for="u in ['ivg', 'ibn']"
                :key="u"
                :class="['val-chip', !isCustomUsage && addForm.usageType === u ? 'active' : '']"
                @tap="selectAddUsage(u)"
              >
                {{ u }}
              </view>
              <view
                :class="['val-chip', isCustomUsage ? 'active' : '']"
                @tap="selectCustomAddUsage"
              >
                自定义
              </view>
            </view>
            <input
              v-if="isCustomUsage"
              class="modal-input mt-10"
              v-model="customUsageInput"
              placeholder="输入自定义给药途径/用法 (如: 泵入、皮下等)"
              @input="onCustomUsageInput"
            />
          </view>

          <!-- 5. 开始时间与预计拔针时间 -->
          <view class="modal-form-item">
            <view class="time-select-row">
              <view class="time-col">
                <text class="modal-label">开始时间:</text>
                <picker mode="time" :value="addStartTimeStr" @change="onAddStartTimeChange">
                  <view class="time-picker-val">{{ addStartTimeStr }} ▾</view>
                </picker>
              </view>
              <view class="time-col">
                <text class="modal-label">预计拔针:</text>
                <picker mode="time" :value="addEndTimeStr" @change="onAddEndTimeChange">
                  <view class="time-picker-val highlight">{{ addEndTimeStr }} ▾</view>
                </picker>
              </view>
            </view>
          </view>

          <!-- 6. 自动记入出入量 -->
          <view class="checkbox-row" @tap="addForm.syncToIntake = !addForm.syncToIntake">
            <checkbox :checked="addForm.syncToIntake" color="#1677ff" />
            <text class="checkbox-tip">自动记入今日入量 (静脉补液: {{ addForm.capacity || 0 }}ml)</text>
          </view>

          <!-- 7. 药袋照片拍照/上传 MinIO -->
          <view class="modal-form-item">
            <text class="modal-label">药袋 / 穿刺凭据照片 (存至MinIO专属桶):</text>
            <view class="image-uploader-row">
              <view class="img-preview-box" v-for="(img, idx) in addImages" :key="idx">
                <image :src="typeof img === 'string' ? img : (img.fileUrl || '')" mode="aspectFill" class="uploaded-img" @tap="previewImg(typeof img === 'string' ? img : (img.fileUrl || ''), addImages)" />
                <view class="del-btn" @tap.stop="addImages.splice(idx, 1)">×</view>
              </view>
              <view class="upload-btn" v-if="addImages.length < 3" @tap="chooseAndUploadImage">
                <text class="cam-icon">📷</text>
                <text class="cam-text">拍照/传图</text>
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="modal-btns add-modal-btns">
          <button class="m-btn cancel" @tap="showAddModal = false">取消</button>
          <button
            :class="['m-btn', 'confirm-add', inBedPatients.length === 0 ? 'is-disabled' : '']"
            :loading="addSubmitting"
            @tap="submitAddInfusion"
          >
            确认登记并开始监护
          </button>
        </view>
      </view>
    </view>

    <!-- 弹窗三：F13 补液巡视打卡 -->
    <view class="modal-mask" v-if="showPatrolModal" @tap="showPatrolModal = false">
      <view class="modal-box" @tap.stop>
        <view class="modal-title">补液巡视打卡</view>
        <view class="modal-patient-info">
          {{ currentPatrolItem?.bedNo }} - {{ currentPatrolItem?.patientName }} ({{ currentPatrolItem?.capacity }}ml)
        </view>

        <view class="modal-form-item">
          <view class="patrol-rate-head">
            <text class="modal-label">补液速度（选填）:</text>
            <view class="patrol-unit-switch">
              <view
                :class="['patrol-unit-btn', patrolDripUnit === 'DROP_MIN' ? 'active' : '']"
                @tap="patrolDripUnit = 'DROP_MIN'"
              >滴/分</view>
              <view
                :class="['patrol-unit-btn', patrolDripUnit === 'ML_H' ? 'active' : '']"
                @tap="patrolDripUnit = 'ML_H'"
              >ml/h</view>
            </view>
          </view>
          <input
            type="number"
            class="modal-input"
            v-model="patrolDripRate"
            :placeholder="patrolDripUnit === 'ML_H' ? '例如 120 ml/h' : '例如 40 滴/分（<15 或 >100 自动预警）'"
          />
        </view>

        <view class="modal-form-item">
          <text class="modal-label">估算剩余量 (ml，选填):</text>
          <input type="number" class="modal-input" v-model="patrolRemainingMl" placeholder="例如 120" />
        </view>

        <view class="modal-form-item">
          <text class="modal-label">巡视情况:</text>
          <radio-group class="modal-radio-group" @change="(e) => (patrolStatus = e.detail.value)">
            <label class="radio-label"><radio value="NORMAL" :checked="patrolStatus === 'NORMAL'" color="#16a34a" /> 正常通畅</label>
            <label class="radio-label"><radio value="ABNORMAL" :checked="patrolStatus === 'ABNORMAL'" color="#ef4444" /> 发现异常</label>
          </radio-group>
        </view>

        <view class="modal-form-item" v-if="patrolStatus === 'ABNORMAL'">
          <text class="modal-label">异常项（可多选）:</text>
          <view class="patrol-chip-wrap">
            <text
              v-for="tag in patrolAbnormalOptions"
              :key="tag"
              :class="['patrol-chip', patrolAbnormalSelected.includes(tag) ? 'active' : '']"
              @tap="togglePatrolAbnormal(tag)"
            >
              {{ tag }}
            </text>
          </view>
        </view>

        <view class="modal-form-item">
          <text class="modal-label">巡视备注 (选填):</text>
          <input class="modal-input" v-model="patrolRemark" placeholder="记录穿刺点观察、调整滴速或患者主诉" />
        </view>

        <view class="modal-btns">
          <button class="m-btn cancel" @tap="showPatrolModal = false">取消</button>
          <button class="m-btn confirm-add" :loading="patrolSubmitting" @tap="submitPatrol">确认打卡</button>
        </view>
      </view>
    </view>

    <!-- 弹窗四：巡视记录明细弹窗 -->
    <view class="modal-mask" v-if="showPatrolHistoryModal" @tap="showPatrolHistoryModal = false">
      <view class="modal-box add-modal-box" @tap.stop>
        <view class="modal-header">
          <text class="modal-title">巡视记录明细</text>
          <view class="modal-close" @tap="showPatrolHistoryModal = false">
            <AppIcon name="close" :size="32" color="#999999" />
          </view>
        </view>

        <view class="modal-patient-info">
          {{ patrolHistoryItem?.bedNo }} - {{ patrolHistoryItem?.patientName }} ({{ patrolHistoryItem?.capacity }}ml)
        </view>

        <scroll-view scroll-y class="patrol-history-scroll">
          <view class="ph-state" v-if="patrolHistoryLoading">加载巡视记录中…</view>
          <view class="ph-state" v-else-if="patrolHistoryList.length === 0">暂无巡视打卡记录</view>

          <view
            v-else
            v-for="p in patrolHistoryList"
            :key="p.id"
            :class="['ph-item', p.status === 'ABNORMAL' ? 'is-abnormal' : '']"
          >
            <view class="ph-head">
              <view class="ph-time-nurse">
                <text class="ph-time">{{ formatPatrolTime(p.patrolTime) }}</text>
                <text class="ph-nurse">{{ p.nurseName || '当班护士' }}</text>
              </view>
              <text :class="['ph-status', p.status === 'ABNORMAL' ? 'abnormal' : 'normal']">
                {{ p.status === 'ABNORMAL' ? '发现异常' : '正常通畅' }}
              </text>
            </view>

            <view class="ph-abnormal-box" v-if="p.status === 'ABNORMAL' && p.abnormalReason">
              <text class="ph-abnormal-label">异常原因：</text>
              <text class="ph-abnormal-val">{{ p.abnormalReason }}</text>
            </view>

            <view class="ph-metrics" v-if="p.dripRate || p.remainingMl !== null && p.remainingMl !== undefined">
              <text class="ph-chip" v-if="p.dripRate">
                滴速 {{ p.dripRate }} {{ p.dripUnit === 'ML_H' ? 'ml/h' : '滴/分' }}
              </text>
              <text class="ph-chip" v-if="p.remainingMl !== null && p.remainingMl !== undefined">
                估算剩余 {{ p.remainingMl }} ml
              </text>
            </view>

            <view class="ph-remark" v-if="p.remark">
              备注：{{ p.remark }}
            </view>
          </view>
        </scroll-view>

        <view class="modal-btns">
          <button class="m-btn cancel" @tap="showPatrolHistoryModal = false">关闭</button>
          <button
            v-if="patrolHistoryItem?.status === 'INFUSING'"
            class="m-btn confirm-add"
            @tap="goPatrolFromHistory"
          >立即巡视打卡</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, computed, onUnmounted } from 'vue'
import { onShow, onHide, onPullDownRefresh } from '@dcloudio/uni-app'
import { getActiveInfusionsApi, getCompletedInfusionsApi, endInfusionApi, createInfusionApi, uploadInfusionImageApi, addInfusionPatrolApi, getInfusionPatrolsApi } from '../../api/infusion'
import { getPatientsApi } from '../../api/patient'
import { useUserStore } from '../../stores/user'
import { trySilentSubscribe } from '../../utils/subscribe'
import StateView from '../../components/StateView.vue'
import DrugPicker from '../../components/DrugPicker.vue'
import AppIcon from '../../components/common/AppIcon.vue'

const userStore = useUserStore()
const loadState = ref('loading')
const tickNow = ref(Date.now())
let tickTimer = null

// 页面停留期间每分钟本地重算，避免「剩 3 分钟」一直不变
function startTick() {
  stopTick()
  tickTimer = setInterval(() => {
    tickNow.value = Date.now()
  }, 30000)
}

function stopTick() {
  if (tickTimer) {
    clearInterval(tickTimer)
    tickTimer = null
  }
}
const currentTab = ref('active')
const activeList = ref([])
const todayCompletedList = ref([])

// 拔针确认弹窗状态
const showEndModal = ref(false)
const ending = ref(false)
const currentEndingItem = ref(null)
const endAmount = ref(0)
const endStatus = ref('COMPLETED')
const endRemark = ref('')
const endDateStr = ref('')
const endTimeStr = ref('')

const endMinDateStr = computed(() => {
  const st = currentEndingItem.value?.startTime
  return st ? st.substring(0, 10) : ''
})

const endMaxDateStr = computed(() => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
})

const endMinTimeStr = computed(() => {
  const st = currentEndingItem.value?.startTime
  if (!st || !endDateStr.value) return '00:00'
  if (endDateStr.value === st.substring(0, 10)) {
    return st.substring(11, 16) || '00:00'
  }
  return '00:00'
})

const endMaxTimeStr = computed(() => {
  if (!endDateStr.value) return '23:59'
  if (endDateStr.value === endMaxDateStr.value) {
    const now = new Date()
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  }
  return '23:59'
})

const formatMinutesHM = (mins) => {
  const abs = Math.abs(Math.round(Number(mins || 0)))
  const h = Math.floor(abs / 60)
  const m = abs % 60
  return h > 0 ? `${h}小时${m}分` : `${m}分`
}

// F13 补液巡视打卡弹窗状态
const showPatrolModal = ref(false)
const patrolSubmitting = ref(false)
const currentPatrolItem = ref(null)
const patrolDripRate = ref('40')
const patrolDripUnit = ref('DROP_MIN')
const patrolRemainingMl = ref('')
const patrolStatus = ref('NORMAL')
const patrolRemark = ref('')
const patrolAbnormalOptions = ['滴速过快/过慢', '穿刺点红肿/外渗', '管路受压/回血', '液体将尽']
const patrolAbnormalSelected = ref([])

const openPatrolModal = (item) => {
  currentPatrolItem.value = item
  patrolDripUnit.value = 'DROP_MIN'
  patrolDripRate.value = '40'
  patrolRemainingMl.value = ''
  patrolStatus.value = 'NORMAL'
  patrolRemark.value = ''
  patrolAbnormalSelected.value = []
  showPatrolModal.value = true
}

const togglePatrolAbnormal = (tag) => {
  const idx = patrolAbnormalSelected.value.indexOf(tag)
  if (idx >= 0) patrolAbnormalSelected.value.splice(idx, 1)
  else patrolAbnormalSelected.value.push(tag)
}

const submitPatrol = async () => {
  if (!currentPatrolItem.value || patrolSubmitting.value) return
  patrolSubmitting.value = true
  try {
    const rate = patrolDripRate.value !== '' ? Number(patrolDripRate.value) : null
    const rem = patrolRemainingMl.value !== '' ? Number(patrolRemainingMl.value) : null
    await addInfusionPatrolApi(currentPatrolItem.value.id, {
      dripRate: Number.isFinite(rate) ? rate : null,
      dripUnit: patrolDripUnit.value,
      remainingMl: Number.isFinite(rem) ? rem : null,
      status: patrolStatus.value,
      abnormalReason: patrolStatus.value === 'ABNORMAL' ? patrolAbnormalSelected.value.join('、') : '',
      remark: patrolRemark.value
    })
    showPatrolModal.value = false
    uni.showToast({ title: '巡视打卡成功', icon: 'success' })
    await loadData()
  } catch (e) {
    uni.showToast({ title: e?.message || '巡视打卡失败', icon: 'none' })
  } finally {
    patrolSubmitting.value = false
  }
}

// 巡视记录明细弹窗状态
const showPatrolHistoryModal = ref(false)
const patrolHistoryLoading = ref(false)
const patrolHistoryItem = ref(null)
const patrolHistoryList = ref([])

const formatPatrolTime = (t) => {
  if (!t) return '—'
  return String(t).replace('T', ' ').substring(5, 16)
}

const openPatrolHistoryModal = async (item) => {
  if (!item || !item.patrolCount) return
  patrolHistoryItem.value = item
  patrolHistoryList.value = []
  showPatrolHistoryModal.value = true
  patrolHistoryLoading.value = true
  try {
    const res = await getInfusionPatrolsApi(item.id)
    patrolHistoryList.value = Array.isArray(res) ? res : []
  } catch (e) {
    patrolHistoryList.value = []
  } finally {
    patrolHistoryLoading.value = false
  }
}

const goPatrolFromHistory = () => {
  const target = patrolHistoryItem.value
  showPatrolHistoryModal.value = false
  if (target) {
    openPatrolModal(target)
  }
}

// 直接添加补液弹窗状态
const showAddModal = ref(false)
const addSubmitting = ref(false)
const inBedPatients = ref([])
const isCustomCap = ref(false)
const isCustomUsage = ref(false)
const customUsageInput = ref('')
const addStartTimeStr = ref('')
const addEndTimeStr = ref('')
const addImages = ref([])

const addForm = reactive({
  patientId: null,
  capacity: 250,
  usageType: 'ivg',
  startTime: '',
  estimatedEndTime: '',
  drugs: [],
  remark: '',
  syncToIntake: true
})

const selectedAddPatient = computed(() =>
  inBedPatients.value.find(p => p.id === addForm.patientId) || null
)

const pad = (n) => (n < 10 ? '0' + n : n)
const getTodayDateStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const formatDateTime = (d) => {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function parseDateTime(str) {
  if (!str) return null
  const m = String(str).match(/(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/)
  if (!m) return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0))
}

/**
 * 拆出药品明细用于逐条展示。
 * 新记录走接口返回的 drugs 数组；历史记录只有 remark 文本
 *（形如「A 250ml + B 2g | 滴速40」），按 + 拆开并把备注切掉。
 */
function drugsOf(item) {
  if (!item) return []
  if (Array.isArray(item.drugs) && item.drugs.length) {
    return item.drugs.filter(d => d && d.name)
  }
  const text = String(item.remark || '').split('|')[0].trim()
  // 老数据是整句自由文本，只有明确用 + 并列时才拆，否则按原文整段展示
  if (!text || text.indexOf('+') < 0) return []
  return text
    .split('+')
    .map(s => s.trim())
    .filter(Boolean)
    .map(name => ({ name, spec: '', dose: '', unit: '', highAlert: 0 }))
}

/** remark 里「| 后面」是滴速之类的自由备注，单独展示 */
function drugNote(item) {
  const parts = String((item && item.remark) || '').split('|')
  return parts.length > 1 ? parts.slice(1).join('|').trim() : ''
}

// 以预计拔针时间为准本地重算剩余分钟与进度，接口返回值只作为初始值
const decoratedActiveList = computed(() => {  const now = tickNow.value
  return activeList.value.map(item => {
    const start = parseDateTime(item.startTime)
    const end = parseDateTime(item.estimatedEndTime)
    const remaining = end ? Math.round((end.getTime() - now) / 60000) : Number(item.remainingMinutes || 0)
    let percent = Number(item.progressPercent || 0)
    if (start && end && end > start) {
      const total = end.getTime() - start.getTime()
      const elapsed = Math.min(Math.max(now - start.getTime(), 0), total)
      percent = Math.round((elapsed / total) * 100)
    }
    return {
      ...item,
      remainingMinutes: remaining,
      isTimeout: remaining < 0,
      progressPercent: percent
    }
  })
})

const timeoutCount = computed(() => {
  return decoratedActiveList.value.filter(item => item.isTimeout).length
})

onShow(() => {
  startTick()
  loadData()
})

onHide(() => {
  stopTick()
})

onUnmounted(() => {
  stopTick()
})

onPullDownRefresh(async () => {
  await loadData()
  uni.stopPullDownRefresh()
})

const loadData = async () => {
  const wardId = userStore.userInfo?.wardId
  if (!wardId) {
    loadState.value = 'error'
    return
  }
  if (activeList.value.length === 0 && todayCompletedList.value.length === 0) {
    loadState.value = 'loading'
  }
  try {
    const [activeRes, completedRes, patientsRes] = await Promise.all([
      getActiveInfusionsApi(wardId),
      getCompletedInfusionsApi(wardId),
      getPatientsApi(wardId)
    ])
    activeList.value = activeRes || []
    todayCompletedList.value = completedRes || []
    inBedPatients.value = (patientsRes || []).filter(p => p.status === 1)
    tickNow.value = Date.now()
    loadState.value = 'ready'
  } catch (e) {
    console.error('加载补液数据失败', e)
    if (activeList.value.length === 0) {
      loadState.value = 'error'
    }
  }
}

const previewImg = (img, list) => {
  uni.previewImage({
    current: img,
    urls: list
  })
}

// 拔针操作
const openEndModal = (item) => {
  currentEndingItem.value = item
  endAmount.value = item.capacity
  endStatus.value = 'COMPLETED'
  endRemark.value = ''
  const now = new Date()
  endDateStr.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  endTimeStr.value = `${pad(now.getHours())}:${pad(now.getMinutes())}`
  showEndModal.value = true
}

const parseDateTimeMs = (str) => {
  if (!str) return NaN
  return new Date(String(str).replace(' ', 'T')).getTime()
}

const validateEndTime = (dateStr, timeStr, silent = false) => {
  const chosenStr = `${dateStr} ${timeStr}:00`
  const chosenMs = parseDateTimeMs(chosenStr)
  const startStr = currentEndingItem.value?.startTime
  const startMs = parseDateTimeMs(startStr)
  if (!isNaN(startMs) && chosenMs < startMs) {
    if (!silent) {
      uni.showToast({ title: `拔针时间不能早于扎针时间（${startStr.substring(5, 16)}）`, icon: 'none' })
    }
    return false
  }
  // 允许最多 59 秒的当前分钟内误差
  const nowMs = Date.now() + 59000
  if (chosenMs > nowMs) {
    if (!silent) {
      uni.showToast({ title: '拔针时间不能晚于当前时间', icon: 'none' })
    }
    return false
  }
  return true
}

const onEndDateChange = (e) => {
  const nextDate = e?.detail?.value
  if (!nextDate) return
  endDateStr.value = nextDate
  // 若切换日期后原时间早于最小值或晚于最大值，自动修正到边界值
  if (endDateStr.value === endMinDateStr.value && endTimeStr.value < endMinTimeStr.value) {
    endTimeStr.value = endMinTimeStr.value
    uni.showToast({ title: '已自动调整为不早于扎针时间', icon: 'none' })
  } else if (endDateStr.value === endMaxDateStr.value && endTimeStr.value > endMaxTimeStr.value) {
    endTimeStr.value = endMaxTimeStr.value
  }
}

const onEndTimeChange = (e) => {
  const nextTime = e?.detail?.value
  if (!nextTime) return
  if (!validateEndTime(endDateStr.value, nextTime)) return
  endTimeStr.value = nextTime
}

const submitEnd = async () => {
  trySilentSubscribe()
  if (endStatus.value === 'STOPPED') {
    if (!endDateStr.value || !endTimeStr.value) {
      uni.showToast({ title: '请选择实际拔针时间', icon: 'none' })
      return
    }
    if (!validateEndTime(endDateStr.value, endTimeStr.value)) {
      return
    }
  }
  ending.value = true
  try {
    const now = new Date()
    const actualEndTime = endStatus.value === 'STOPPED'
      ? `${endDateStr.value} ${endTimeStr.value}:00`
      : `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`

    await endInfusionApi({
      infusionId: currentEndingItem.value.id,
      actualEndTime,
      actualIntakeAmount: Number(endAmount.value),
      status: endStatus.value,
      remark: endRemark.value
    })

    uni.showToast({ title: '已成功拔针', icon: 'success' })
    showEndModal.value = false
    await loadData()
  } catch (e) {
  } finally {
    ending.value = false
  }
}

// 直接在本页打开添加补液弹窗
const openAddModal = () => {
  const now = new Date()
  addStartTimeStr.value = `${pad(now.getHours())}:${pad(now.getMinutes())}`
  addForm.startTime = `${getTodayDateStr()} ${addStartTimeStr.value}:00`
  addForm.capacity = 250
  addForm.usageType = 'ivg'
  addForm.drugs = []
  addForm.remark = ''
  addForm.syncToIntake = true
  isCustomCap.value = false
  isCustomUsage.value = false
  customUsageInput.value = ''
  addImages.value = []

  addForm.patientId = inBedPatients.value.length > 0 ? inBedPatients.value[0].id : null
  calcAddEndTime()
  showAddModal.value = true
}

const selectPatient = (p) => {
  addForm.patientId = p.id
}

const selectAddCapacity = (cap) => {
  isCustomCap.value = false
  addForm.capacity = cap
  calcAddEndTime()
  syncCapacityToDrugDose(cap)
}

const syncCapacityToDrugDose = (cap) => {
  if (!Array.isArray(addForm.drugs) || addForm.drugs.length === 0 || !cap) return
  const capStr = String(cap)
  if (addForm.drugs.length === 1) {
    addForm.drugs = [{ ...addForm.drugs[0], dose: capStr }]
    return
  }
  const emptyIdx = addForm.drugs.findIndex((d) => !d.dose || String(d.dose).trim() === '')
  if (emptyIdx >= 0) {
    addForm.drugs = addForm.drugs.map((d, idx) => (idx === emptyIdx ? { ...d, dose: capStr } : d))
  }
}

const selectAddUsage = (u) => {
  isCustomUsage.value = false
  addForm.usageType = u
}

const selectCustomAddUsage = () => {
  isCustomUsage.value = true
  addForm.usageType = customUsageInput.value.trim()
}

const onCustomUsageInput = (e) => {
  const val = (e.detail?.value !== undefined ? e.detail.value : customUsageInput.value) || ''
  addForm.usageType = val.trim()
}

const calcAddEndTime = () => {
  let minutes = 90
  if (addForm.capacity <= 100) minutes = 45
  else if (addForm.capacity <= 250) minutes = 90
  else if (addForm.capacity <= 500) minutes = 150
  else minutes = 240

  const [h, m] = (addStartTimeStr.value || '00:00').split(':').map(Number)
  const [sYear, sMonth, sDay] = (addForm.startTime ? addForm.startTime.split(' ')[0] : getTodayDateStr()).split('-').map(Number)
  const start = new Date(sYear, sMonth - 1, sDay, h, m, 0)
  const end = new Date(start.getTime() + minutes * 60 * 1000)

  addEndTimeStr.value = `${pad(end.getHours())}:${pad(end.getMinutes())}`
  addForm.estimatedEndTime = formatDateTime(end)
}

const onAddStartTimeChange = (e) => {
  addStartTimeStr.value = e.detail.value
  addForm.startTime = `${getTodayDateStr()} ${addStartTimeStr.value}:00`
  calcAddEndTime()
}

const onAddEndTimeChange = (e) => {
  addEndTimeStr.value = e.detail.value
  const [sDate, sTime] = (addForm.startTime || `${getTodayDateStr()} 00:00:00`).split(' ')
  const [sYear, sMonth, sDay] = sDate.split('-').map(Number)
  const [sHour, sMinute] = sTime.split(':').map(Number)
  const [eHour, eMinute] = addEndTimeStr.value.split(':').map(Number)

  const estDate = new Date(sYear, sMonth - 1, sDay, eHour, eMinute, 0)
  // 如果拔针时分小于开始时分，说明跨天到次日
  if (eHour < sHour || (eHour === sHour && eMinute < sMinute)) {
    estDate.setDate(estDate.getDate() + 1)
  }
  addForm.estimatedEndTime = formatDateTime(estDate)
}

// 拍照上传药袋图片
const uploadSelectedPaths = async (paths) => {
  if (!paths || paths.length === 0) return
  uni.showLoading({ title: '上传药袋中...' })
  try {
    for (const tempPath of paths) {
      const url = await uploadInfusionImageApi(tempPath)
      const validUrl = (typeof url === 'string') ? url : (url?.fileUrl || '')
      if (validUrl) {
        addImages.value.push(validUrl)
      }
    }
  } catch (e) {
    uni.showToast({ title: '部分图片上传失败', icon: 'none' })
  } finally {
    uni.hideLoading()
  }
}

const chooseAndUploadImage = () => {
  const remain = 3 - addImages.value.length
  if (remain <= 0) return

  // #ifdef MP-WEIXIN
  if (typeof uni.chooseMedia === 'function') {
    uni.chooseMedia({
      count: remain,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: (res) => {
        const paths = (res.tempFiles || []).map((f) => f.tempFilePath).filter(Boolean)
        uploadSelectedPaths(paths)
      },
      fail: (err) => {
        const msg = String(err?.errMsg || '')
        if (msg.includes('cancel')) return
        uni.showToast({ title: '选择图片失败: ' + (msg || '请检查相册/相机权限'), icon: 'none' })
      }
    })
    return
  }
  // #endif

  uni.chooseImage({
    count: remain,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: (res) => {
      uploadSelectedPaths(res.tempFilePaths || [])
    },
    fail: (err) => {
      const msg = String(err?.errMsg || '')
      if (msg.includes('cancel')) return
      uni.showToast({ title: '选择图片失败: ' + (msg || '请检查相册/相机权限'), icon: 'none' })
    }
  })
}

// 提交补液登记
const submitAddInfusion = async () => {
  trySilentSubscribe()
  if (inBedPatients.value.length === 0) {
    uni.showToast({ title: '当前病区暂无在床患者', icon: 'none' })
    return
  }
  if (!addForm.patientId) {
    uni.showToast({ title: '请选择在床病患', icon: 'none' })
    return
  }
  if (!addForm.drugs || !addForm.drugs.length) {
    uni.showToast({ title: '请从字典选择补液药物', icon: 'none' })
    return
  }
  if (!addForm.usageType || !addForm.usageType.trim()) {
    uni.showToast({ title: '请选择或输入给药途径', icon: 'none' })
    return
  }

  addSubmitting.value = true
  try {
    const payload = {
      patientId: addForm.patientId,
      capacity: Number(addForm.capacity),
      usageType: addForm.usageType,
      startTime: addForm.startTime,
      estimatedEndTime: addForm.estimatedEndTime,
      drugs: addForm.drugs.map((d) => ({
        id: d.id || null,
        name: d.name,
        spec: d.spec || '',
        unit: d.unit || '',
        highAlert: d.highAlert || 0,
        manual: !!d.manual
      })),
      remark: (addForm.remark || '').trim(),
      syncToIntake: addForm.syncToIntake,
      imageUrls: addImages.value
    }

    await createInfusionApi(payload)
    uni.showToast({ title: '登记成功，监护开启', icon: 'success' })
    showAddModal.value = false
    currentTab.value = 'active'
    await loadData()
  } catch (e) {
  } finally {
    addSubmitting.value = false
  }
}
</script>

<style scoped>
.infusion-list-container {
  padding: 24rpx;
  background-color: #f5f7fa;
  min-height: 100vh;
  box-sizing: border-box;
  padding-bottom: 120rpx;
}

.timeout-banner {
  display: flex;
  align-items: center;
  gap: 10rpx;
  background: #fff2f0;
  border: 1rpx solid #ffccc7;
  border-radius: 14rpx;
  padding: 16rpx 22rpx;
  margin: 0 0 20rpx 0;
}

.tb-icon {
  font-size: 30rpx;
  line-height: 1;
}

.tb-text {
  font-size: 27rpx;
  color: #cf1322;
  font-weight: 600;
}

.summary-card {
  display: flex;
  background: #ffffff;
  border-radius: 20rpx;
  padding: 26rpx 0;
  margin-bottom: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(15, 23, 42, 0.05);
}

.summary-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  border-right: 1rpx solid #f0f0f0;
}

.summary-item:last-child {
  border-right: none;
}

.summary-item .num {
  font-size: 40rpx;
  font-weight: bold;
  color: #262626;
}

.summary-item .num.highlight {
  color: #1677ff;
}

.summary-item .num.timeout {
  color: #ff4d4f;
}

.summary-item .label {
  font-size: 24rpx;
  color: #8c8c8c;
  margin-top: 6rpx;
}

/* 顶部操作条 */
.top-action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #ffffff;
  border-radius: 18rpx;
  padding: 18rpx 24rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(15, 23, 42, 0.05);
}

.ward-title {
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex: 1;
  min-width: 0;
}

.ward-tag {
  background: #e6f4ff;
  color: #1677ff;
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  font-weight: 600;
  flex-shrink: 0;
}

.ward-name {
  font-size: 27rpx;
  font-weight: 600;
  color: #1f2937;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.quick-add-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  background: linear-gradient(135deg, #2b85ff, #1677ff);
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 600;
  border-radius: 32rpx;
  padding: 0 26rpx;
  height: 62rpx;
  line-height: 1;
  margin: 0;
  flex-shrink: 0;
  box-shadow: 0 4rpx 12rpx rgba(22, 119, 255, 0.25);
}

.quick-add-btn::after {
  border: none;
}

.btn-icon {
  font-size: 26rpx;
  line-height: 1;
  margin-right: 6rpx;
}

.tab-segment {
  display: flex;
  background: #e9eef5;
  border-radius: 16rpx;
  padding: 8rpx;
  margin-bottom: 24rpx;
}

.tab-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 64rpx;
  line-height: 1;
  font-size: 27rpx;
  color: #595959;
  border-radius: 12rpx;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.tab-item.active {
  background: #ffffff;
  color: #1677ff;
  font-weight: 600;
  box-shadow: 0 2rpx 8rpx rgba(15, 23, 42, 0.08);
}

.card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 26rpx;
  margin-bottom: 22rpx;
  box-shadow: 0 4rpx 16rpx rgba(15, 23, 42, 0.05);
  border-left: 8rpx solid #1677ff;
}

.card.is-warn {
  border-left-color: #faad14;
  background-color: #fffdf6;
}

.card.is-timeout {
  border-left-color: #ff4d4f;
  background-color: #fff7f7;
}

.card.completed-card {
  border-left-color: #52c41a;
}

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 18rpx;
}

.bed-patient {
  display: flex;
  align-items: center;
  gap: 14rpx;
  flex: 1;
  min-width: 0;
}

.bed-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1.2;
  color: #1677ff;
  background: #e6f4ff;
  padding: 6rpx 16rpx;
  border-radius: 10rpx;
  flex-shrink: 0;
}

.bed-badge.gray {
  background: #f0f0f0;
  color: #595959;
}

.patient-name {
  font-size: 31rpx;
  font-weight: 700;
  color: #1f2937;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 23rpx;
  line-height: 1.2;
  padding: 8rpx 18rpx;
  border-radius: 30rpx;
  font-weight: 600;
  flex-shrink: 0;
}

.pill-normal {
  background: #e6f4ff;
  color: #1677ff;
}

.pill-warn {
  background: #fff7e6;
  color: #d46b08;
}

.pill-timeout {
  background: #fff1f0;
  color: #cf1322;
  font-weight: bold;
}

.status-done {
  font-size: 24rpx;
  color: #52c41a;
  background: #f6ffed;
  padding: 6rpx 16rpx;
  border-radius: 30rpx;
}

.drug-block {
  background: #fafcff;
  border: 1rpx solid #eef3ff;
  border-radius: 12rpx;
  padding: 14rpx 14rpx 4rpx;
  margin-bottom: 14rpx;
}

.drug-block-head {
  display: flex;
  align-items: center;
  margin-bottom: 10rpx;
}

.drug-block-label {
  font-size: 24rpx;
  color: #8c8c8c;
}

.drug-block-head .usage-tag {
  margin-left: auto;
}

.drug-row {
  display: flex;
  align-items: flex-start;
  background: #ffffff;
  border: 1rpx solid #e8eefc;
  border-radius: 10rpx;
  padding: 12rpx 14rpx;
  margin-bottom: 10rpx;
}

.drug-index {
  width: 32rpx;
  height: 32rpx;
  line-height: 32rpx;
  text-align: center;
  background: #e6f0ff;
  color: #1677ff;
  font-size: 20rpx;
  border-radius: 50%;
  margin-right: 12rpx;
  margin-top: 4rpx;
  flex-shrink: 0;
}

.drug-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
}

.drug-name {
  font-size: 27rpx;
  color: #1677ff;
  font-weight: 600;
  margin-right: 10rpx;
}

.drug-spec {
  font-size: 24rpx;
  color: #595959;
  margin-right: 10rpx;
}

.drug-dose {
  font-size: 24rpx;
  color: #389e0d;
  font-weight: 600;
}

.drug-alert {
  font-size: 20rpx;
  color: #cf1322;
  background: #fff1f0;
  border-radius: 6rpx;
  padding: 3rpx 8rpx;
  margin-left: 8rpx;
  flex-shrink: 0;
}

.drug-fallback {
  display: block;
  font-size: 26rpx;
  color: #262626;
  padding-bottom: 10rpx;
  line-height: 1.5;
}

.drug-note {
  display: block;
  font-size: 23rpx;
  color: #8c8c8c;
  padding: 0 2rpx 10rpx;
  line-height: 1.4;
}

.meta-row {
  display: flex;
  align-items: center;
  font-size: 26rpx;
  margin-bottom: 10rpx;
  color: #595959;
}

.meta-row.meta-split {
  justify-content: space-between;
  gap: 16rpx;
}

.meta-pair {
  display: flex;
  align-items: center;
}

.meta-row.highlight-row {
  background: #fafcff;
  padding: 8rpx 12rpx;
  border-radius: 8rpx;
  border: 1rpx solid #eef3ff;
}

.meta-label {
  color: #8c8c8c;
  width: 136rpx;
  flex-shrink: 0;
}

.meta-val {
  color: #262626;
}

.medicine-title {
  color: #1677ff;
  font-weight: bold;
  flex: 1;
}

.meta-val.font-bold {
  font-weight: bold;
}

.text-success {
  color: #52c41a;
}

.sub-plan {
  color: #8c8c8c;
  font-size: 22rpx;
  margin-left: 8rpx;
}

.time-range {
  color: #262626;
  font-weight: 500;
}

.usage-tag {
  background: #f0f5ff;
  color: #2f54eb;
  font-size: 22rpx;
  padding: 2rpx 12rpx;
  border-radius: 6rpx;
  margin-left: 12rpx;
  font-weight: 500;
}

.nurse-label {
  font-size: 24rpx;
  color: #8c8c8c;
}

.nurse-row {
  display: flex;
  justify-content: space-between;
  margin-top: 6rpx;
  border-top: 1rpx dashed #f0f0f0;
  padding-top: 8rpx;
}

.progress-box {
  margin: 16rpx 0;
}

.thumb-previews {
  display: flex;
  gap: 12rpx;
  margin-top: 14rpx;
}

.thumb-img {
  width: 90rpx;
  height: 90rpx;
  border-radius: 8rpx;
  border: 1rpx solid #e8e8e8;
}

.card-actions {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-top: 20rpx;
  padding-top: 20rpx;
  border-top: 1rpx dashed #e8edf5;
}

.action-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  margin: 0;
  padding: 0 24rpx;
  height: 70rpx;
  line-height: 1;
  font-size: 27rpx;
  font-weight: 600;
  border-radius: 35rpx;
  white-space: nowrap;
}

.action-btn::after {
  border: none;
}

.end-btn {
  background: linear-gradient(135deg, #ff5c5e, #ff4d4f);
  color: #ffffff;
  box-shadow: 0 4rpx 12rpx rgba(255, 77, 79, 0.24);
}

.empty-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80rpx 0;
}

.empty-icon {
  font-size: 72rpx;
}

.empty-title {
  font-size: 30rpx;
  color: #262626;
  margin-top: 16rpx;
  font-weight: 500;
}

.empty-add-btn {
  margin-top: 24rpx;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  background: linear-gradient(135deg, #2b85ff, #1677ff);
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 600;
  border-radius: 38rpx;
  padding: 0 42rpx;
  height: 76rpx;
  line-height: 1;
  box-shadow: 0 6rpx 16rpx rgba(22, 119, 255, 0.25);
}

.empty-add-btn::after {
  border: none;
}

/* 悬浮加号按钮 (FAB) */
.fab-btn {
  position: fixed;
  right: 36rpx;
  bottom: 80rpx;
  width: 110rpx;
  height: 110rpx;
  border-radius: 55rpx;
  background: #1677ff;
  color: #ffffff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8rpx 20rpx rgba(22, 119, 255, 0.4);
  z-index: 99;
}

.fab-icon {
  font-size: 36rpx;
  line-height: 36rpx;
  font-weight: bold;
}

.fab-text {
  font-size: 20rpx;
  margin-top: 4rpx;
}

/* 弹窗通用样式 */
.modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.modal-box {
  background: #ffffff;
  width: 86%;
  border-radius: 20rpx;
  padding: 32rpx;
  box-sizing: border-box;
}

.add-modal-box {
  max-height: 85vh;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
  padding-bottom: 12rpx;
  border-bottom: 1rpx solid #f0f0f0;
}

.modal-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #303133;
}

.modal-close {
  font-size: 36rpx;
  color: #909399;
  padding: 8rpx;
}

.add-form-scroll {
  flex: 1;
  min-height: 0;
  max-height: 62vh;
}

.modal-patient-info {
  background: #f0f5ff;
  color: #1677ff;
  font-size: 26rpx;
  text-align: center;
  padding: 12rpx;
  border-radius: 8rpx;
  margin-bottom: 24rpx;
}

.modal-form-item {
  margin-bottom: 24rpx;
}

.modal-label {
  font-size: 26rpx;
  color: #595959;
  margin-bottom: 12rpx;
  display: block;
}

.modal-label.required {
  font-weight: 500;
  color: #303133;
}

.modal-input {
  background: #f5f7fa;
  height: 76rpx;
  padding: 0 20rpx;
  border-radius: 8rpx;
  font-size: 28rpx;
}

.bed-select-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 12rpx;
}

.bed-select-head .modal-label {
  margin-bottom: 0;
}

.bed-selected-pill {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  padding: 4rpx 14rpx;
  background: #eff6ff;
  border: 1rpx solid #bfdbfe;
  border-radius: 20rpx;
  font-size: 21rpx;
  font-weight: 600;
  color: #1677ff;
  max-width: 280rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bed-selected-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  background: #1677ff;
  flex-shrink: 0;
}

.bed-count-tip {
  font-size: 22rpx;
  color: #94a3b8;
}

.bed-select-panel {
  background: #f8fafc;
  border: 1rpx solid #eef2f6;
  border-radius: 16rpx;
  padding: 14rpx;
}

.bed-select-scroll {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  max-height: 224rpx;
  overflow-y: auto;
}

.bed-empty-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 28rpx 24rpx;
  background: #f8fafc;
  border: 1rpx dashed #cbd5e1;
  border-radius: 12rpx;
  text-align: center;
}

.bed-empty-title {
  font-size: 26rpx;
  font-weight: 600;
  color: #475569;
  line-height: 1.4;
}

.bed-empty-desc {
  font-size: 22rpx;
  color: #94a3b8;
  margin-top: 6rpx;
  line-height: 1.4;
}

.bed-empty-refresh {
  margin-top: 16rpx;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 52rpx;
  line-height: 1;
  padding: 0 24rpx;
  font-size: 23rpx;
  font-weight: 600;
  color: #1677ff;
  background: #eff6ff;
  border: 1rpx solid #bfdbfe;
  border-radius: 26rpx;
}

.bed-select-chip {
  position: relative;
  background: #ffffff;
  border: 1.5rpx solid #e2e8f0;
  border-radius: 14rpx;
  padding: 14rpx 10rpx 12rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  box-shadow: 0 2rpx 6rpx rgba(15, 23, 42, 0.03);
  transition: all 0.15s ease;
}

.bed-select-chip.active {
  border-color: #1677ff;
  background: linear-gradient(135deg, #f0f7ff 0%, #e0edff 100%);
  box-shadow: 0 4rpx 12rpx rgba(22, 119, 255, 0.16);
}

.bed-check-mark {
  position: absolute;
  top: -1rpx;
  right: -1rpx;
  width: 28rpx;
  height: 24rpx;
  border-radius: 0 12rpx 0 12rpx;
  background: #1677ff;
  color: #ffffff;
  font-size: 18rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.bed-select-chip .b-no {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2rpx 12rpx;
  border-radius: 10rpx;
  background: #f1f5f9;
  font-size: 24rpx;
  font-weight: 700;
  color: #1e293b;
  line-height: 1.3;
}

.bed-select-chip.active .b-no {
  background: #1677ff;
  color: #ffffff;
}

.bed-select-chip .b-name {
  margin-top: 8rpx;
  font-size: 23rpx;
  font-weight: 500;
  color: #475569;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bed-select-chip.active .b-name {
  color: #0f172a;
  font-weight: 600;
}

.chip-group {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.val-chip {
  background: #f5f5f5;
  color: #595959;
  font-size: 26rpx;
  padding: 10rpx 22rpx;
  border-radius: 8rpx;
}

.val-chip.active {
  background: #e6f4ff;
  color: #1677ff;
  font-weight: bold;
  border: 1rpx solid #1677ff;
}

.mt-10 {
  margin-top: 14rpx;
}

.time-select-row {
  display: flex;
  gap: 20rpx;
}

.time-col {
  flex: 1;
}

.time-picker-val {
  background: #f5f7fa;
  height: 72rpx;
  line-height: 72rpx;
  padding: 0 16rpx;
  border-radius: 8rpx;
  font-size: 28rpx;
  color: #303133;
}

.time-picker-val.highlight {
  color: #1677ff;
  font-weight: bold;
}

.checkbox-row {
  display: flex;
  align-items: center;
  margin-bottom: 24rpx;
}

.checkbox-tip {
  font-size: 24rpx;
  color: #606266;
  margin-left: 10rpx;
}

.image-uploader-row {
  display: flex;
  gap: 16rpx;
}

.img-preview-box {
  position: relative;
  width: 120rpx;
  height: 120rpx;
}

.uploaded-img {
  width: 100%;
  height: 100%;
  border-radius: 8rpx;
}

.del-btn {
  position: absolute;
  top: -12rpx;
  right: -12rpx;
  width: 36rpx;
  height: 36rpx;
  background: rgba(0, 0, 0, 0.6);
  color: #ffffff;
  border-radius: 18rpx;
  text-align: center;
  line-height: 34rpx;
  font-size: 24rpx;
}

.upload-btn {
  width: 120rpx;
  height: 120rpx;
  background: #f5f7fa;
  border: 2rpx dashed #d9d9d9;
  border-radius: 8rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.cam-icon {
  font-size: 36rpx;
}

.cam-text {
  font-size: 20rpx;
  color: #8c8c8c;
  margin-top: 4rpx;
}

.modal-radio-group {
  display: flex;
  gap: 24rpx;
}

.end-time-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 12rpx;
}

.end-time-head .modal-label {
  margin-bottom: 0;
}

.end-start-tip {
  font-size: 22rpx;
  color: #1677ff;
  background: #eff6ff;
  padding: 4rpx 14rpx;
  border-radius: 16rpx;
}

.radio-label {
  font-size: 26rpx;
  color: #262626;
}

.modal-btns {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-top: 24rpx;
  flex-shrink: 0;
}

.m-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  margin: 0;
  padding: 0 24rpx;
  height: 80rpx;
  line-height: 1;
  font-size: 28rpx;
  font-weight: 600;
  border-radius: 40rpx;
  white-space: nowrap;
}

.m-btn::after {
  border: none;
}

.m-btn.cancel {
  background: #f5f5f5;
  color: #595959;
}

.add-modal-btns .m-btn.cancel {
  flex: 0.85;
  min-width: 150rpx;
}

.add-modal-btns .m-btn.confirm-add {
  flex: 1.85;
  padding: 0 28rpx;
}

.m-btn.confirm {
  background: #ff4d4f;
  color: #ffffff;
}

.m-btn.confirm-add {
  background: linear-gradient(135deg, #2b85ff, #1677ff);
  color: #ffffff;
  box-shadow: 0 6rpx 16rpx rgba(22, 119, 255, 0.25);
}

.m-btn.confirm-add.is-disabled {
  background: #cbd5e1;
  color: #ffffff;
  box-shadow: none;
}

.patrol-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 14rpx;
  padding: 12rpx 18rpx;
  border-radius: 12rpx;
  background: #f8fafc;
  font-size: 24rpx;
}
.patrol-strip-main {
  flex: 1;
  min-width: 0;
}
.patrol-strip-link {
  font-size: 22rpx;
  color: #1677ff;
  font-weight: 600;
  flex-shrink: 0;
}
.patrol-strip.due {
  background: #fff7ed;
  border: 1rpx solid #fed7aa;
}
.patrol-strip.abnormal {
  background: #fff1f2;
  border: 1rpx solid #fecdd3;
}
.patrol-strip-err {
  color: #cf1322;
  font-weight: 600;
}
.patrol-strip-warn {
  color: #c2410c;
  font-weight: 600;
}
.patrol-strip-ok {
  color: #15803d;
}
.patrol-strip-muted {
  color: #94a3b8;
}

/* 巡视记录明细弹窗 */
.patrol-history-scroll {
  flex: 1;
  min-height: 0;
  max-height: 55vh;
}
.ph-state {
  padding: 50rpx 0;
  text-align: center;
  font-size: 25rpx;
  color: #94a3b8;
}
.ph-item {
  background: #f8fafc;
  border: 1rpx solid #e2e8f0;
  border-radius: 14rpx;
  padding: 18rpx 20rpx;
  margin-bottom: 14rpx;
}
.ph-item.is-abnormal {
  background: #fff9f9;
  border-color: #fecdd3;
  border-left: 6rpx solid #ff4d4f;
}
.ph-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.ph-time-nurse {
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex: 1;
  min-width: 0;
}
.ph-time {
  font-size: 25rpx;
  font-weight: 700;
  color: #1e293b;
}
.ph-nurse {
  font-size: 23rpx;
  color: #64748b;
}
.ph-status {
  font-size: 21rpx;
  font-weight: 600;
  padding: 4rpx 14rpx;
  border-radius: 20rpx;
  flex-shrink: 0;
}
.ph-status.normal {
  background: #f0fdf4;
  color: #15803d;
  border: 1rpx solid #bbf7d0;
}
.ph-status.abnormal {
  background: #fef2f2;
  color: #cf1322;
  border: 1rpx solid #fecaca;
}
.ph-abnormal-box {
  margin-top: 10rpx;
  padding: 8rpx 14rpx;
  background: #fff1f0;
  border-radius: 8rpx;
  font-size: 23rpx;
  color: #cf1322;
}
.ph-abnormal-label {
  font-weight: 600;
}
.ph-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 10rpx;
}
.ph-chip {
  font-size: 22rpx;
  color: #1677ff;
  background: #eff6ff;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}
.ph-remark {
  margin-top: 8rpx;
  font-size: 23rpx;
  color: #475569;
  line-height: 1.45;
}
.patrol-btn {
  background: #eff6ff;
  color: #1677ff;
  border: 1rpx solid #bfdbfe;
}
.patrol-chip-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 8rpx;
}
.patrol-chip {
  padding: 8rpx 18rpx;
  border-radius: 999rpx;
  font-size: 24rpx;
  background: #f1f5f9;
  color: #475569;
  border: 1rpx solid #e2e8f0;
}
.patrol-chip.active {
  background: #fee2e2;
  color: #b91c1c;
  border-color: #fca5a5;
}
.patrol-rate-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10rpx;
}
.patrol-rate-head .modal-label {
  margin-bottom: 0;
}
.patrol-unit-switch {
  display: flex;
  background: #f1f5f9;
  border-radius: 12rpx;
  padding: 4rpx;
  gap: 4rpx;
}
.patrol-unit-btn {
  padding: 6rpx 16rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
  color: #64748b;
}
.patrol-unit-btn.active {
  background: #ffffff;
  color: #0284c7;
  font-weight: 700;
  box-shadow: 0 2rpx 6rpx rgba(15, 23, 42, 0.08);
}
</style>
