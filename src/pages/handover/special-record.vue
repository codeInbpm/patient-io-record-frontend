<template>
  <view class="special-record-container">
    <!-- 自定义导航栏：标题在 iOS/Android 均完整显示 -->
    <CustomNavBar title="每日交接班特殊记录" />

    <!-- 顶部状态与日期卡片 -->
    <view class="top-meta-card">
      <view class="date-ward-row">
        <picker mode="date" :value="currentDate" @change="onDateChange">
          <view class="date-picker-wrap">
            <text class="date-text">{{ currentDate }}</text>
            <text class="picker-arrow">▾</text>
          </view>
        </picker>
        <view class="status-badge" :class="statusBadgeClass">
          {{ statusBadgeText }}
        </view>
      </view>

      <view class="ward-desc-row">
        <text class="ward-desc">当前病区：{{ currentWardName }} (共 {{ inBedPatients.length }} 位在床患者)</text>
        <view class="history-entry-btn" @tap="goToHistoryPage">
          <text>🗂️ 历史清册</text>
        </view>
      </view>

      <!-- 历史只读模式提示横幅（限制只能填写当天的） -->
      <view class="history-mode-banner" v-if="!isToday">
        <text class="banner-text">⚠️ 历史记录查阅模式 (只读)，交班填报仅限当天！</text>
        <button class="back-today-btn" size="mini" @tap="backToToday">返回今日</button>
      </view>

      <!-- 统一交班说明：特殊事项仅做登记台账，交班与签字统一在活页交班完成 -->
      <view class="sync-bed-sheet-tip">
        <text>💡 保存后自动同步至《电子活页交班本》，交班提交与接班签名请统一在工作台活页交班完成</text>
      </view>

      <!-- 特别备忘预览 -->
      <view class="handover-notes-box" v-if="handoverNotes">
        <text class="notes-tag">交班备忘:</text>
        <text class="notes-content">{{ handoverNotes }}</text>
      </view>

      <!-- 接班电子签名留痕展示 -->
      <view class="sign-preview-bar" v-if="successorSignatureUrl" @tap="previewSuccessorSignature">
        <view class="sign-preview-meta">
          <text class="sign-preview-label">接班电子签名</text>
          <text class="sign-preview-sub">点击查看大图</text>
        </view>
        <image class="sign-preview-img" :src="successorSignatureUrl" mode="aspectFit" />
      </view>
    </view>

    <!-- 分段导航 -->
    <view class="tab-segment">
      <view
        :class="['tab-btn', currentSegment === 'focus' ? 'active' : '']"
        @tap="currentSegment = 'focus'"
      >
        特殊关注项 (7项)
      </view>
      <view
        :class="['tab-btn', currentSegment === 'pipes' ? 'active' : '']"
        @tap="currentSegment = 'pipes'"
      >
        巡视与导管留置 (12项)
      </view>
    </view>

    <!-- 1. 特殊关注项 (7项) -->
    <view class="section-content" v-if="currentSegment === 'focus'">
      <!-- 请假 -->
      <view class="group-box">
        <view class="group-header">
          <text class="group-title">请假病患</text>
          <text class="add-text" v-if="canEdit" @tap="openQuickPicker('leave')">+ 选床登记</text>
        </view>
        <view class="tags-wrap" v-if="leaveList.length > 0">
          <view class="chip" v-for="(item, idx) in leaveList" :key="idx">
            {{ item.bedNo }} {{ item.patientName }}
            <text class="close-x" v-if="canEdit" @tap="leaveList.splice(idx, 1)">×</text>
          </view>
        </view>
        <view class="empty-hint" v-else>无请假离院病患</view>
      </view>

      <!-- 泻药 -->
      <view class="group-box">
        <view class="group-header">
          <text class="group-title">泻药服用</text>
          <text class="add-text" v-if="canEdit" @tap="openQuickPicker('laxative')">+ 选床登记</text>
        </view>
        <view class="items-list" v-if="laxativeList.length > 0">
          <view class="item-card" v-for="(item, idx) in laxativeList" :key="idx">
            <text class="item-bed">{{ item.bedNo }} {{ item.patientName }}</text>
            <text class="item-detail">{{ item.time }} {{ item.name }}</text>
            <text class="close-x" v-if="canEdit" @tap="laxativeList.splice(idx, 1)">×</text>
          </view>
        </view>
        <view class="empty-hint" v-else>无服用泻药记录</view>
      </view>

      <!-- 体温异常 -->
      <view class="group-box">
        <view class="group-header">
          <text class="group-title">体温异常 (≥37.5℃)</text>
          <text class="add-text" v-if="canEdit" @tap="openQuickPicker('temp')">+ 选床登记</text>
        </view>
        <view class="tags-wrap" v-if="tempList.length > 0">
          <view class="chip warn" v-for="(item, idx) in tempList" :key="idx">
            {{ item.bedNo }} {{ item.patientName }}: {{ item.val }}℃
            <text class="close-x" v-if="canEdit" @tap="tempList.splice(idx, 1)">×</text>
          </view>
        </view>
        <view class="empty-hint" v-else>病区体温均正常</view>
      </view>

      <!-- 血糖 -->
      <view class="group-box">
        <view class="group-header">
          <text class="group-title">血糖监测</text>
          <text class="add-text" v-if="canEdit" @tap="openQuickPicker('sugar')">+ 选床登记</text>
        </view>
        <view class="tags-wrap" v-if="sugarList.length > 0">
          <view class="chip" v-for="(item, idx) in sugarList" :key="idx">
            {{ item.bedNo }} {{ item.patientName }}: {{ item.type ? item.type + ' ' : '' }}{{ item.val }}mmol/L{{ item.remark ? '（' + item.remark + '）' : '' }}
            <text class="close-x" v-if="canEdit" @tap="sugarList.splice(idx, 1)">×</text>
          </view>
        </view>
        <view class="empty-hint" v-else>无特殊血糖记录</view>
      </view>

      <!-- 血压 -->
      <view class="group-box">
        <view class="group-header">
          <text class="group-title">异常血压</text>
          <text class="add-text" v-if="canEdit" @tap="openQuickPicker('bp')">+ 选床登记</text>
        </view>
        <view class="tags-wrap" v-if="bpList.length > 0">
          <view class="chip" v-for="(item, idx) in bpList" :key="idx">
            {{ item.bedNo }} {{ item.patientName }}: {{ item.val }} mmHg
            <text class="close-x" v-if="canEdit" @tap="bpList.splice(idx, 1)">×</text>
          </view>
        </view>
        <view class="empty-hint" v-else>无异常血压记录</view>
      </view>

      <!-- 尿量关注 -->
      <view class="group-box">
        <view class="group-header">
          <text class="group-title">尿量关注 / 少尿</text>
          <text class="add-text" v-if="canEdit" @tap="openQuickPicker('urine')">+ 选床登记</text>
        </view>
        <view class="tags-wrap" v-if="urineList.length > 0">
          <view class="chip warn" v-for="(item, idx) in urineList" :key="idx">
            {{ item.bedNo }} {{ item.patientName }}: {{ item.val }} ml
            <text class="close-x" v-if="canEdit" @tap="urineList.splice(idx, 1)">×</text>
          </view>
        </view>
        <view class="empty-hint" v-else>尿量监测正常</view>
      </view>

      <!-- 特殊情况待办列表 -->
      <view class="group-box">
        <view class="group-header">
          <text class="group-title">特殊情况待办清单</text>
          <text class="todo-counter" v-if="specialTodoList.length > 0">
            已完成 {{ specialTodoList.filter(t => t.done).length }}/{{ specialTodoList.length }}
          </text>
        </view>

        <!-- 新增待办输入栏 -->
        <view class="todo-input-row" v-if="canEdit">
          <input
            class="todo-input"
            v-model="newSpecialTodo"
            placeholder="输入交班待办事项，如：3床夜间注意防跌倒..."
            confirm-type="done"
            @confirm="addSpecialTodo"
          />
          <view class="todo-add-btn" @tap="addSpecialTodo">+ 添加</view>
        </view>

        <!-- 待办事项列表 -->
        <view class="todo-list" v-if="specialTodoList.length > 0">
          <view
            class="todo-item"
            v-for="(item, idx) in specialTodoList"
            :key="idx"
            @tap="canEdit && toggleSpecialTodo(idx)"
          >
            <view class="todo-check" :class="{ checked: item.done }">
              <text class="todo-check-icon" v-if="item.done">✓</text>
            </view>
            <text class="todo-text" :class="{ done: item.done }">{{ item.text }}</text>
            <view class="todo-del" v-if="canEdit" @tap.stop="removeSpecialTodo(idx)">×</view>
          </view>
        </view>
        <view class="empty-hint" v-else>
          {{ canEdit ? '暂无特殊待办事项，请在上方输入添加' : '无特殊情况记录' }}
        </view>
      </view>
    </view>

    <!-- 2. 巡视与导管留置 (12项，带加号选床登记) -->
    <view class="section-content" v-else>
      <view class="pipe-hint-banner">
        💡 系统已智能预填，亦可轻点「+ 选床登记」添加或移除病患
      </view>

      <view class="group-box" v-for="p in pipeConfigs" :key="p.key">
        <view class="group-header">
          <text class="group-title">{{ p.name }}</text>
          <text class="add-text" v-if="canEdit" @tap="openQuickPicker('pipe', p.key, p.name)">+ 选床登记</text>
        </view>
        <view class="tags-wrap" v-if="pipes[p.key] && pipes[p.key].length > 0">
          <view
            class="chip"
            v-for="(item, idx) in pipes[p.key]"
            :key="idx"
            @tap="canEdit && p.key === 'maint' && openMaintEdit(item)"
          >
            {{ item.bedNo }} {{ item.patientName }}<text v-if="item.drug || item.time" style="font-size: 22rpx; margin-left: 6rpx; color: #0958d9;">({{ [item.time, item.drug].filter(Boolean).join(' ') }})</text>
            <text class="close-x" v-if="canEdit" @tap.stop="pipes[p.key].splice(idx, 1)">×</text>
          </view>
        </view>
        <view class="empty-hint" v-else>暂无留置患者</view>
      </view>
    </view>

    <!-- 快速选床与录入弹窗 -->
    <view class="modal-mask" v-if="showPickerModal" @tap="showPickerModal = false">
      <view class="picker-panel" @tap.stop>
        <view class="picker-header">
          <text class="picker-title">{{ currentPickerTitle }}</text>
          <text class="picker-close" @tap="showPickerModal = false">✕</text>
        </view>

        <!-- 在床患者快捷点选矩阵 -->
        <view class="picker-sub">第一步：轻点选择床位</view>
        <view class="bed-matrix">
          <view
            v-for="p in inBedPatients"
            :key="p.id"
            :class="['matrix-btn', selectedPatient?.id === p.id ? 'active' : '', (pickerType === 'pipe' && currentPipeKey === 'maint' && hasMaintForPatient(p.id)) ? 'has-maint' : '']"
            @tap="selectPickerPatient(p)"
          >
            <text class="b-no">{{ p.bedNo }}</text>
            <text class="b-name">{{ p.patientName }}</text>
          </view>
        </view>

        <!-- 第二步：数值录入 -->
        <view class="picker-sub" style="margin-top: 24rpx;" v-if="pickerType !== 'pipe' && pickerType !== 'leave'">第二步：输入数值</view>
        <view class="picker-sub selected-tip" style="margin-top: 24rpx;" v-else-if="currentPipeKey === 'maint'">
          第二步：录入用药信息 (已选中 {{ selectedPatient?.bedNo }} {{ selectedPatient?.patientName }}<text v-if="editingMaintIndex >= 0"> · 已有记录可修改</text>)
        </view>
        <view class="picker-sub selected-tip" style="margin-top: 24rpx;" v-else>第二步：已选中 {{ selectedPatient?.bedNo }} {{ selectedPatient?.patientName }}</view>

        <!-- 维持液用药信息（支持药品库检索/新增 + 手动填写名称与用量） -->
        <view v-if="pickerType === 'pipe' && currentPipeKey === 'maint'" class="input-row-col">
          <picker mode="time" :value="maintFluidTime" @change="(e) => maintFluidTime = e.detail.value">
            <view class="picker-trigger-box">
              <text class="picker-t-label">用药时间 (几点用药):</text>
              <text class="picker-t-val">{{ maintFluidTime }} ▾</text>
            </view>
          </picker>
          <view class="maint-drug-picker-wrap">
            <DrugPicker
              v-model="maintFluidDrugs"
              :max="5"
              placeholder="输入药名或拼音首字母，如 tbgqs"
            />
          </view>
          <view class="manual-drug-box">
            <text class="manual-drug-label">药品库没有？手动添加临时用药（可填用量）：</text>
            <view class="manual-drug-row">
              <input
                class="val-input manual-name-input"
                v-model="maintFluidDrug"
                placeholder="药名，如 盐水"
              />
              <input
                type="digit"
                class="val-input manual-dose-input"
                v-model="maintManualDose"
                placeholder="用量"
              />
              <input
                class="val-input manual-unit-input"
                v-model="maintManualUnit"
                placeholder="单位"
                maxlength="6"
              />
              <view class="manual-add-btn" @tap="appendManualMaintDrug">+加入</view>
            </view>
          </view>
        </view>

        <!-- 体温快捷 (33-45°C) -->
        <view v-if="pickerType === 'temp'" class="input-row">
          <input type="digit" class="val-input" v-model="tempInput" placeholder="输入温度 33-45℃" />
          <view class="quick-chips">
            <view class="q-chip" @tap="tempInput = '36.5'">36.5℃</view>
            <view class="q-chip" @tap="tempInput = '37.8'">37.8℃</view>
            <view class="q-chip" @tap="tempInput = '38.5'">38.5℃</view>
          </view>
        </view>

        <!-- 血压 (000-999) -->
        <view v-if="pickerType === 'bp'" class="input-row bp-input-row">
          <input
            type="number"
            class="val-input bp-input"
            v-model="bpHigh"
            placeholder="收缩压 000-999"
            placeholder-class="bp-ph"
            maxlength="3"
          />
          <text class="bp-sep">/</text>
          <input
            type="number"
            class="val-input bp-input"
            v-model="bpLow"
            placeholder="舒张压 000-999"
            placeholder-class="bp-ph"
            maxlength="3"
          />
        </view>

        <!-- 血糖 -->
        <view v-if="pickerType === 'sugar'" class="sugar-box">
          <view class="sugar-val-row">
            <input type="digit" class="val-input" v-model="sugarVal" placeholder="输入血糖数值 (mmol/L)" style="flex: 1;" />
          </view>
          <view class="sugar-ref-row">
            <view
              v-for="opt in sugarRefOptions"
              :key="opt.label"
              :class="['sugar-ref-chip', sugarType === opt.value ? 'active' : '']"
              @tap="toggleSugarType(opt.value)"
            >
              {{ opt.label }}
            </view>
          </view>
          <view class="sugar-warn-tip" v-if="sugarAbnormalTip">
            ⚠️ {{ sugarAbnormalTip }}
          </view>
          <input
            class="val-input"
            v-model="sugarRemark"
            placeholder="备注（选填）：若血糖超出或低于正常范围，可备注情况"
            style="margin-top: 12rpx;"
          />
        </view>

        <!-- 尿量 -->
        <view v-if="pickerType === 'urine'" class="input-row">
          <input type="number" class="val-input" v-model="urineVal" placeholder="尿量(ml)" />
        </view>

        <!-- 泻药 -->
        <view v-if="pickerType === 'laxative'" class="lax-box">
          <!-- 1. 原生时间选择组件 + 快捷时间 -->
          <view class="lax-time-row">
            <picker
              mode="time"
              :value="laxativeTime || currentTimeHHMM()"
              @change="onLaxativeTimeChange"
            >
              <view class="lax-time-picker">
                <text class="lax-time-label">服药时间</text>
                <text class="lax-time-val">{{ laxativeTime || '选择时间' }} ▾</text>
              </view>
            </picker>
            <view class="lax-quick-times">
              <text class="lax-q-chip" @tap="setLaxativeTimeNow">此刻</text>
              <text
                v-for="t in ['08:00', '14:00', '20:00']"
                :key="t"
                :class="['lax-q-chip', laxativeTime === t ? 'active' : '']"
                @tap="laxativeTime = t"
              >{{ t }}</text>
            </view>
          </view>

          <!-- 2. 药名：关联药品字典 + 支持手动输入/入库 -->
          <view class="lax-drug-wrap">
            <view class="lax-drug-input-box">
              <input
                class="lax-drug-input"
                v-model="laxativeName"
                placeholder="搜药名/拼音首字母，或直接手动输入"
                placeholder-class="bp-ph"
                @input="onLaxativeDrugInput"
                @focus="onLaxativeDrugFocus"
              />
              <text class="lax-clear" v-if="laxativeName" @tap="clearLaxativeDrug">✕</text>
            </view>

            <view class="lax-suggest-panel" v-if="laxativePanelVisible">
              <scroll-view scroll-y class="lax-suggest-scroll">
                <view
                  v-for="(d, idx) in laxativeDrugResults"
                  :key="d.id || idx"
                  class="lax-suggest-item"
                  @tap="selectLaxativeDrug(d)"
                >
                  <view class="lax-s-main">
                    <text class="lax-s-name">{{ d.genericName }}</text>
                    <text class="lax-s-spec" v-if="d.spec">{{ d.spec }}</text>
                  </view>
                  <text class="lax-s-tag" v-if="d.highAlert === 1">高警示</text>
                </view>

                <view class="lax-suggest-empty" v-if="!laxativeDrugResults.length && !laxativeDrugLoading">
                  <text>字典暂无「{{ laxativeName.trim() }}」，可直接手输使用</text>
                </view>
                <view class="lax-suggest-loading" v-if="laxativeDrugLoading">
                  <text>搜索药品字典中…</text>
                </view>
              </scroll-view>

              <view
                class="lax-add-dict-btn"
                v-if="laxativeName.trim() && !exactLaxativeMatch"
                @tap="addLaxativeDrugToDict"
              >
                {{ laxativeAdding ? '正在入库…' : `＋ 将「${laxativeName.trim()}」加入药品库并选用` }}
              </view>
            </view>
          </view>
        </view>

        <view class="picker-actions">
          <button
            v-if="pickerType === 'pipe' && currentPipeKey === 'maint' && editingMaintIndex >= 0"
            class="delete-maint-btn"
            @tap="deleteCurrentMaint"
          >删除</button>
          <button class="continue-btn" @tap="confirmQuickAdd(false)">
            {{ (pickerType === 'pipe' && currentPipeKey === 'maint' && editingMaintIndex >= 0) ? '保存并继续' : '加入并继续' }}
          </button>
          <button class="confirm-btn" @tap="confirmQuickAdd()">
            {{ (pickerType === 'pipe' && currentPipeKey === 'maint' && editingMaintIndex >= 0) ? '保存修改' : '加入并关闭' }}
          </button>
        </view>
      </view>
    </view>

    <!-- 弹窗：交班提交 - 必须选择接班护士与备忘 -->
    <view class="modal-mask" v-if="showSubmitModal" @tap="showSubmitModal = false">
      <view class="modal-box submit-modal-panel" @tap.stop>
        <view class="submit-modal-header">
          <text class="submit-modal-title">交班提交确认</text>
          <text class="modal-close" @tap="showSubmitModal = false">✕</text>
        </view>

        <view class="submit-info-row">
          <text class="s-label">当班交班护士:</text>
          <text class="s-val">{{ currentNurseRealName }}</text>
        </view>

        <view class="submit-form-item">
          <text class="s-label required">第一步：指定接班护士 *</text>
          <view class="nurse-select-matrix">
            <view
              v-for="nurse in nurseList"
              :key="nurse.id"
              :class="['nurse-chip', selectedSuccessorNurse?.id === nurse.id ? 'active' : '']"
              @tap="selectedSuccessorNurse = nurse"
            >
              <text class="n-name">{{ nurse.realName }}</text>
              <text class="n-job">{{ nurse.jobNumber || '护士' }}</text>
            </view>
          </view>
        </view>

        <view class="submit-form-item">
          <text class="s-label">第二步：交班特别备忘 / 嘱咐事项</text>
          <textarea
            class="submit-notes-input"
            v-model="handoverNotesInput"
            placeholder="可输入给接班护士的重点交班嘱咐、夜间注意事项等..."
          />
        </view>

        <view class="modal-btns">
          <button class="m-btn cancel" @tap="showSubmitModal = false">取消</button>
          <button class="m-btn confirm-submit" :loading="saving" @tap="confirmSubmitHandover">
            确认提交交班
          </button>
        </view>
      </view>
    </view>

    <!-- 底部常驻操作栏（交班提交与接班签名已统一收口至工作台「活页交班」） -->
    <view class="bottom-action-bar">
      <!-- 模式一：当前是今日且未归档，保存特殊事项登记并可直达活页交班提交 -->
      <block v-if="canEdit">
        <button class="action-btn draft" :loading="saving" @tap="handleSaveDraft">保存登记</button>
        <button class="action-btn submit" @tap="goToBedSheetHandover">去活页交班 ›</button>
      </block>

      <!-- 模式二：护士长核签归档按钮 -->
      <button class="action-btn sign" v-if="userStore.isHeadNurse && recordId && recordStatus !== 'LOCKED'" @tap="handleSign">
        护士长核签
      </button>

      <!-- 模式三：历史查看模式，提供一键回到今日 -->
      <button class="action-btn back-today-action" v-if="!isToday" @tap="backToToday">
        📅 返回今日填报
      </button>
    </view>

    <!-- 弹窗：接班护士手写电子签名 -->
    <view class="sign-modal-mask" v-if="showSignModal" @tap.self="closeSignModal">
      <view class="sign-modal-card">
        <view class="sign-modal-head">
          <text class="sign-modal-title">接班确认与手写签名</text>
          <text class="sign-modal-close" @tap="closeSignModal">✕</text>
        </view>

        <view class="sign-field">
          <text class="sign-field-label">接班护士姓名</text>
          <input
            class="sign-name-input"
            v-model="signReceiverName"
            placeholder="请输入接班护士姓名"
            maxlength="20"
          />
        </view>

        <view class="sign-pad-head">
          <text class="sign-field-label">手写电子签名 *</text>
          <text class="sign-clear-btn" @tap="clearSpecialSign">重签</text>
        </view>
        <view class="sign-pad-box">
          <canvas
            id="specialSignPad"
            canvas-id="specialSignPad"
            class="sign-canvas"
            :disable-scroll="true"
            @touchstart.stop.prevent="onSpecialSignStart"
            @touchmove.stop.prevent="onSpecialSignMove"
            @touchend.stop.prevent="onSpecialSignEnd"
          />
          <text v-if="!specialHasInk" class="sign-pad-placeholder">请在此区域手写签名</text>
        </view>

        <view class="sign-agree-row" @tap="signAgreed = !signAgreed">
          <view class="sign-checkbox" :class="{ checked: signAgreed }">{{ signAgreed ? '✓' : '' }}</view>
          <text class="sign-agree-text">本人已现场核对本病区特殊关注项与管路巡视记录，确认正式接班。</text>
        </view>

        <view class="sign-modal-actions">
          <button class="sign-btn cancel" @tap="closeSignModal">取消</button>
          <button class="sign-btn submit" :loading="signSubmitting" @tap="submitSpecialSign">
            确认签名并接班
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, computed, nextTick, getCurrentInstance } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  getSpecialHandoverApi,
  saveSpecialHandoverApi,
  signSpecialHandoverApi,
  confirmSpecialHandoverApi,
  uploadSignatureApi
} from '../../api/handover'
import { getPatientsApi } from '../../api/patient'
import { getNurseOptionsApi } from '../../api/nurse'
import { searchDrugsApi, saveDrugApi } from '../../api/dict'
import { useUserStore } from '../../stores/user'
import DrugPicker from '../../components/DrugPicker.vue'
import CustomNavBar from '../../components/CustomNavBar.vue'

const instance = getCurrentInstance()
const userStore = useUserStore()
const currentWardId = ref(36)
const currentDate = ref('')
const todayDateStr = ref('')
const recordStatus = ref('DRAFT')
const recordId = ref(null)
const currentSegment = ref('focus')
const saving = ref(false)

// 交接信息
const handoverNurseId = ref(null)
const handoverNurseName = ref('')
const handoverTimeStr = ref('')
const successorNurseId = ref(null)
const successorNurseName = ref('')
const successorConfirmTime = ref('')
const successorSignatureUrl = ref('')
const handoverNotes = ref('')

// 手写签名弹窗状态
const showSignModal = ref(false)
const signReceiverName = ref('')
const signAgreed = ref(false)
const specialHasInk = ref(false)
const signSubmitting = ref(false)
let specialSignCtx = null
let specialDrawing = false
let specialLastPoint = null
let specialCanvasSize = { width: 0, height: 0, left: 0, top: 0 }
const currentNurseRealName = computed(() => userStore.userInfo?.realName || '当班护士')

const inBedPatients = ref([])
const selectedPatient = ref(null)

// 关注项
const leaveList = ref([])
const laxativeList = ref([])
const tempList = ref([])
const sugarList = ref([])
const bpList = ref([])
const urineList = ref([])
const specialTodoList = ref([])
const newSpecialTodo = ref('')

function parseSpecialCasesToTodos(raw) {
  if (!raw || typeof raw !== 'string') return []
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      if (/^(☑|\[✓\]|\[x\]|\[X\])\s*/.test(line)) {
        return { text: line.replace(/^(☑|\[✓\]|\[x\]|\[X\])\s*/, ''), done: true }
      }
      if (/^(☐|\[\s?\])\s*/.test(line)) {
        return { text: line.replace(/^(☐|\[\s?\])\s*/, ''), done: false }
      }
      return { text: line, done: false }
    })
    .filter((item) => item.text.length > 0)
}

function serializeTodosToSpecialCases(list) {
  return (list || [])
    .filter((item) => item && String(item.text || '').trim().length > 0)
    .map((item) => `${item.done ? '☑' : '☐'} ${String(item.text).trim()}`)
    .join('\n')
}

function addSpecialTodo() {
  const val = String(newSpecialTodo.value || '').trim()
  if (!val) {
    uni.showToast({ title: '请输入待办事项内容', icon: 'none' })
    return
  }
  specialTodoList.value.push({ text: val, done: false })
  newSpecialTodo.value = ''
}

function toggleSpecialTodo(idx) {
  const item = specialTodoList.value[idx]
  if (item) {
    item.done = !item.done
  }
}

function removeSpecialTodo(idx) {
  specialTodoList.value.splice(idx, 1)
}

// 12项管路巡视
const pipes = reactive({
  level1: [],
  monitor: [],
  maint: [],
  ivg: [],
  picc: [],
  cvc: [],
  port: [],
  nasobiliary: [],
  gastro: [],
  catheter: [],
  abdom: [],
  other: []
})

const pipeConfigs = [
  { name: 'I级护理', key: 'level1' },
  { name: '监护', key: 'monitor' },
  { name: '维持液', key: 'maint' },
  { name: 'IVG (静滴)', key: 'ivg' },
  { name: 'PICC', key: 'picc' },
  { name: 'CVC', key: 'cvc' },
  { name: 'PORT', key: 'port' },
  { name: '鼻胆管', key: 'nasobiliary' },
  { name: '胃肠减压', key: 'gastro' },
  { name: '导尿管', key: 'catheter' },
  { name: '腹腔引流管', key: 'abdom' },
  { name: '其他导管', key: 'other' }
]

// 选床录入弹窗状态
const showPickerModal = ref(false)
const pickerType = ref('')
const currentPickerTitle = ref('')
// 默认值必须为空：预填假数据会被误当成真实体征写入交班记录
const tempInput = ref('')
const bpHigh = ref('')
const bpLow = ref('')
const sugarType = ref('')
const sugarVal = ref('')
const sugarRemark = ref('')
const sugarRefOptions = [
  { value: '空腹', label: '空腹 3.8~6.1', min: 3.8, max: 6.1 },
  { value: '随机', label: '随机 <11.1', min: 3.8, max: 11.1 },
  { value: '餐后2h', label: '餐后2h 4.4~7.8', min: 4.4, max: 7.8 }
]

const toggleSugarType = (val) => {
  sugarType.value = sugarType.value === val ? '' : val
}

const sugarAbnormalTip = computed(() => {
  if (!sugarVal.value) return ''
  const v = Number(sugarVal.value)
  if (isNaN(v) || v <= 0) return ''
  const matched = sugarRefOptions.find(o => o.value === sugarType.value)
  if (matched) {
    if (matched.value === '随机') {
      if (v >= 11.1 || v < 3.8) return `已超出随机血糖正常范围（<11.1，且不宜低于3.8），可备注情况`
    } else if (v < matched.min || v > matched.max) {
      return `已超出${matched.value}正常范围（${matched.min}~${matched.max}），可备注情况`
    }
    return ''
  }
  if (v < 3.8 || v > 11.1) {
    return '血糖可能低于或超出正常范围（空腹3.8~6.1 / 随机<11.1 / 餐后2h 4.4~7.8），可备注情况'
  }
  if (v > 6.1) {
    return '提示：空腹正常3.8~6.1，餐后2h 4.4~7.8，随机<11.1；如异常可在下方备注'
  }
  return ''
})
const urineVal = ref('')
const laxativeTime = ref('')
const laxativeName = ref('')
const laxativeDrugResults = ref([])
const laxativePanelVisible = ref(false)
const laxativeDrugLoading = ref(false)
const laxativeAdding = ref(false)
let laxativeSearchTimer = null

const currentTimeHHMM = () => {
  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

const exactLaxativeMatch = computed(() => {
  const kw = laxativeName.value.trim().toLowerCase()
  if (!kw) return false
  return laxativeDrugResults.value.some(d => (d.genericName || '').toLowerCase() === kw)
})

const onLaxativeTimeChange = (e) => {
  if (e?.detail?.value) {
    laxativeTime.value = e.detail.value
  }
}

const setLaxativeTimeNow = () => {
  laxativeTime.value = currentTimeHHMM()
}

const fetchLaxativeDrugs = async (kw) => {
  laxativeDrugLoading.value = true
  try {
    const res = await searchDrugsApi(kw || '', { limit: 8 })
    laxativeDrugResults.value = Array.isArray(res) ? res : (res?.list || [])
  } catch (e) {
    laxativeDrugResults.value = []
  } finally {
    laxativeDrugLoading.value = false
  }
}

const onLaxativeDrugFocus = () => {
  laxativePanelVisible.value = true
  fetchLaxativeDrugs(laxativeName.value.trim())
}

const onLaxativeDrugInput = () => {
  laxativePanelVisible.value = true
  if (laxativeSearchTimer) clearTimeout(laxativeSearchTimer)
  laxativeSearchTimer = setTimeout(() => {
    fetchLaxativeDrugs(laxativeName.value.trim())
  }, 220)
}

const clearLaxativeDrug = () => {
  laxativeName.value = ''
  laxativePanelVisible.value = true
  fetchLaxativeDrugs('')
}

const selectLaxativeDrug = (d) => {
  laxativeName.value = d.genericName || ''
  laxativePanelVisible.value = false
}

const addLaxativeDrugToDict = async () => {
  const name = laxativeName.value.trim()
  if (!name || laxativeAdding.value) return
  laxativeAdding.value = true
  try {
    await saveDrugApi({
      genericName: name,
      spec: '',
      aliasNames: '',
      tradeName: '',
      isHighAlert: 0
    })
    uni.showToast({ title: '已加入药品库', icon: 'none' })
    laxativePanelVisible.value = false
  } catch (e) {
    // 失败时仍保留手输药名可用
  } finally {
    laxativeAdding.value = false
  }
}
const maintFluidTime = ref('')
const maintFluidDrug = ref('')
const maintManualDose = ref('')
const maintManualUnit = ref('ml')
const maintFluidDrugs = ref([])
const currentPipeKey = ref('')
const editingMaintIndex = ref(-1)

// 交班提交弹窗状态
const showSubmitModal = ref(false)
const nurseList = ref([])
const selectedSuccessorNurse = ref(null)
const handoverNotesInput = ref('')

const isToday = computed(() => currentDate.value === todayDateStr.value)
const canEdit = computed(() => isToday.value && recordStatus.value !== 'LOCKED')

const currentWardName = computed(() => {
  return userStore.userInfo?.wardName || '7#19B消化内科三病区'
})

const statusBadgeClass = computed(() => {
  if (recordStatus.value === 'LOCKED') return 'locked'
  if (successorConfirmTime.value) return 'confirmed'
  if (recordStatus.value === 'SUBMITTED') return 'submitted'
  return 'draft'
})

const statusBadgeText = computed(() => {
  if (recordStatus.value === 'LOCKED') return '🔒 护士长已核签归档'
  if (successorConfirmTime.value) return '✓ 已接班确认'
  if (recordStatus.value === 'SUBMITTED') return '⏳ 已交班 (待接班确认)'
  return '✎ 草稿编辑中'
})

const pad = (n) => (n < 10 ? '0' + n : n)

onLoad((options) => {
  const now = new Date()
  todayDateStr.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  currentDate.value = options.date || todayDateStr.value
  currentWardId.value = userStore.userInfo?.wardId || 36
  loadData()
  loadNurses()
})

const backToToday = () => {
  currentDate.value = todayDateStr.value
  loadData()
}

const onDateChange = (e) => {
  const val = e.detail.value
  currentDate.value = val
  if (val !== todayDateStr.value) {
    uni.showToast({ title: '已进入历史查看模式 (只读)', icon: 'none' })
  }
  loadData()
}

const goToHistoryPage = () => {
  uni.navigateTo({ url: '/pages/handover/history' })
}

const goToBedSheetHandover = () => {
  uni.navigateTo({
    url: `/pages/handover/bed-sheet?wardId=${currentWardId.value}&date=${currentDate.value}`
  })
}

const loadNurses = async () => {
  try {
    const res = await getNurseOptionsApi(currentWardId.value)
    nurseList.value = (res || []).filter(n => n.status === 1)
  } catch (e) {}
}

const loadData = async () => {
  try {
    // 1. 获取在床患者
    const pList = await getPatientsApi(currentWardId.value)
    inBedPatients.value = (pList || []).filter(p => p.status === 1)
    if (inBedPatients.value.length > 0) {
      selectedPatient.value = inBedPatients.value[0]
    }

    // 2. 获取交接表
    const res = await getSpecialHandoverApi(currentWardId.value, currentDate.value)
    if (res) {
      recordId.value = res.id
      recordStatus.value = res.status || 'DRAFT'
      handoverNurseId.value = res.handoverNurseId
      handoverNurseName.value = res.handoverNurseName
      handoverTimeStr.value = res.handoverTime ? res.handoverTime.replace('T', ' ').substring(11, 16) : ''
      successorNurseId.value = res.successorNurseId
      successorNurseName.value = res.successorNurseName
      successorConfirmTime.value = res.successorConfirmTime || ''
      successorSignatureUrl.value = res.successorSignatureUrl || ''
      handoverNotes.value = res.handoverNotes || ''

      leaveList.value = JSON.parse(res.leaveHospitalJson || '[]')
      laxativeList.value = JSON.parse(res.laxativeJson || '[]')
      tempList.value = JSON.parse(res.temperatureAbnormalJson || '[]')
      sugarList.value = JSON.parse(res.bloodSugarJson || '[]')
      bpList.value = JSON.parse(res.bloodPressureJson || '[]')
      urineList.value = JSON.parse(res.urineVolumeJson || '[]')
      specialTodoList.value = parseSpecialCasesToTodos(res.specialCases || '')

      pipes.level1 = JSON.parse(res.pipeLevel1Json || '[]')
      pipes.monitor = JSON.parse(res.pipeMonitorJson || '[]')
      pipes.maint = JSON.parse(res.pipeMaintFluidJson || '[]')
      pipes.ivg = JSON.parse(res.pipeIvgJson || '[]')
      pipes.picc = JSON.parse(res.pipePiccJson || '[]')
      pipes.cvc = JSON.parse(res.pipeCvcJson || '[]')
      pipes.port = JSON.parse(res.pipePortJson || '[]')
      pipes.nasobiliary = JSON.parse(res.pipeNasobiliaryJson || '[]')
      pipes.gastro = JSON.parse(res.pipeGastroDecompJson || '[]')
      pipes.catheter = JSON.parse(res.pipeCatheterJson || '[]')
      pipes.abdom = JSON.parse(res.pipeAbdomDrainJson || '[]')
      pipes.other = JSON.parse(res.pipeOtherJson || '[]')
    }
  } catch (e) {}
}

const hasMaintForPatient = (patientId) => {
  if (!patientId) return false
  return (pipes.maint || []).some((i) => Number(i.patientId) === Number(patientId))
}

// 兼容旧数据：如果记录只有拼接后的 drug 文本没有 drugs 数组，自动拆回结构化数组以便修改用量/删除
const parseDrugTextToList = (drugText) => {
  if (!drugText || !String(drugText).trim()) return []
  return String(drugText)
    .split(/\s*\+\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*([a-zA-Z\u4e00-\u9fa5%]*)$/)
      if (m) {
        return {
          id: null,
          name: m[1].trim(),
          spec: '',
          dose: m[2],
          unit: m[3] || 'ml',
          highAlert: 0,
          manual: true
        }
      }
      return {
        id: null,
        name: part,
        spec: '',
        dose: '',
        unit: 'ml',
        highAlert: 0,
        manual: true
      }
    })
}

const syncMaintFormForPatient = (patient) => {
  const now = new Date()
  const nowStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`
  maintFluidDrug.value = ''
  maintManualDose.value = ''
  maintManualUnit.value = 'ml'
  if (!patient) {
    editingMaintIndex.value = -1
    maintFluidTime.value = nowStr
    maintFluidDrugs.value = []
    return
  }
  const idx = (pipes.maint || []).findIndex((i) => Number(i.patientId) === Number(patient.id))
  editingMaintIndex.value = idx
  if (idx >= 0) {
    const rec = pipes.maint[idx]
    maintFluidTime.value = rec.time || nowStr
    if (Array.isArray(rec.drugs) && rec.drugs.length > 0) {
      maintFluidDrugs.value = rec.drugs.map((d) => ({ ...d }))
    } else {
      maintFluidDrugs.value = parseDrugTextToList(rec.drug)
    }
  } else {
    maintFluidTime.value = nowStr
    maintFluidDrugs.value = []
  }
}

const selectPickerPatient = (p) => {
  selectedPatient.value = p
  if (pickerType.value === 'pipe' && currentPipeKey.value === 'maint') {
    syncMaintFormForPatient(p)
  }
}

const appendManualMaintDrug = () => {
  const name = maintFluidDrug.value.trim()
  if (!name) {
    uni.showToast({ title: '请先输入临时药品名称', icon: 'none' })
    return
  }
  const dose = String(maintManualDose.value || '').trim()
  const unit = String(maintManualUnit.value || '').trim() || 'ml'
  maintFluidDrugs.value = [
    ...(maintFluidDrugs.value || []),
    {
      id: null,
      name,
      spec: '',
      dose,
      unit: dose ? unit : '',
      highAlert: 0,
      manual: true
    }
  ]
  maintFluidDrug.value = ''
  maintManualDose.value = ''
  maintManualUnit.value = 'ml'
}

const deleteCurrentMaint = () => {
  if (editingMaintIndex.value < 0) return
  const target = pipes.maint[editingMaintIndex.value]
  uni.showModal({
    title: '删除确认',
    content: `确定删除 ${target?.bedNo || ''} ${target?.patientName || ''} 的维持液记录吗？`,
    success: (res) => {
      if (res.confirm) {
        pipes.maint.splice(editingMaintIndex.value, 1)
        syncMaintFormForPatient(selectedPatient.value)
        uni.showToast({ title: '已删除该床维持液', icon: 'none' })
      }
    }
  })
}

const openMaintEdit = (item) => {
  if (!canEdit.value) return
  const hit = inBedPatients.value.find((p) => Number(p.id) === Number(item.patientId))
  if (hit) {
    selectedPatient.value = hit
  }
  openQuickPicker('pipe', 'maint', '维持液')
}

const openQuickPicker = (type, pipeKey = '', pipeName = '') => {
  if (!canEdit.value) return
  pickerType.value = type
  if (type === 'pipe') {
    currentPipeKey.value = pipeKey
    currentPickerTitle.value = `登记【${pipeName}】病患`
    if (pipeKey === 'maint') {
      syncMaintFormForPatient(selectedPatient.value)
    }
  } else {
    currentPipeKey.value = ''
    if (type === 'leave') currentPickerTitle.value = '请假病患登记'
    else if (type === 'temp') currentPickerTitle.value = '异常体温登记'
    else if (type === 'laxative') {
      currentPickerTitle.value = '泻药服用登记'
      if (!laxativeTime.value) laxativeTime.value = currentTimeHHMM()
      laxativePanelVisible.value = false
    }
    else if (type === 'bp') currentPickerTitle.value = '异常血压登记'
    else if (type === 'sugar') currentPickerTitle.value = '血糖登记'
    else if (type === 'urine') currentPickerTitle.value = '尿量关注登记'
  }
  showPickerModal.value = true
}

const confirmQuickAdd = (closeAfter = true) => {
  if (!selectedPatient.value) {
    uni.showToast({ title: '请先点选床位', icon: 'none' })
    return
  }
  const base = {
    bedNo: selectedPatient.value.bedNo,
    patientId: selectedPatient.value.id,
    patientName: selectedPatient.value.patientName
  }

  if (pickerType.value === 'pipe' && currentPipeKey.value) {
    const list = pipes[currentPipeKey.value] || []
    if (currentPipeKey.value === 'maint') {
      const mergedDrugs = (maintFluidDrugs.value || []).map((d) => ({ ...d }))
      const manualName = maintFluidDrug.value.trim()
      if (manualName) {
        const dose = String(maintManualDose.value || '').trim()
        const unit = String(maintManualUnit.value || '').trim() || 'ml'
        mergedDrugs.push({
          id: null,
          name: manualName,
          spec: '',
          dose,
          unit: dose ? unit : '',
          highAlert: 0,
          manual: true
        })
      }
      const pickedParts = mergedDrugs
        .map((d) => {
          const name = (d.name || '').trim()
          if (!name) return ''
          const doseText = d.dose ? `${d.dose}${d.unit || ''}` : ''
          const detail = doseText || (d.spec || '').trim()
          return detail ? `${name} ${detail}` : name
        })
        .filter(Boolean)
      const finalDrugText = pickedParts.join(' + ')
      if (!finalDrugText) {
        uni.showToast({ title: '请从药品库选择或手动输入药品名称', icon: 'none' })
        return
      }
      const payload = {
        ...base,
        drug: finalDrugText,
        drugs: mergedDrugs,
        time: maintFluidTime.value || ''
      }
      if (editingMaintIndex.value >= 0 && list[editingMaintIndex.value]) {
        list.splice(editingMaintIndex.value, 1, payload)
      } else {
        list.push(payload)
      }
      maintFluidDrug.value = ''
      maintManualDose.value = ''
      maintManualUnit.value = 'ml'
      if (!closeAfter) {
        syncMaintFormForPatient(selectedPatient.value)
      }
    } else {
      if (list.some(i => i.patientId === base.patientId)) {
        uni.showToast({ title: '该病患已在列表中', icon: 'none' })
        return
      }
      list.push(base)
    }
  } else if (pickerType.value === 'leave') {
    if (leaveList.value.some(i => i.patientId === base.patientId)) {
      uni.showToast({ title: '该病患已在请假列表', icon: 'none' })
      return
    }
    leaveList.value.push(base)
  } else if (pickerType.value === 'temp') {
    const val = Number(tempInput.value)
    if (isNaN(val) || val < 33 || val > 45) {
      uni.showToast({ title: '体温范围须在 33-45℃ 之间', icon: 'none' })
      return
    }
    tempList.value.push({ ...base, val })
    tempInput.value = '' 
  } else if (pickerType.value === 'bp') {
    const high = Number(bpHigh.value)
    const low = Number(bpLow.value)
    if (!bpHigh.value || !bpLow.value) {
      uni.showToast({ title: '请填写收缩压与舒张压', icon: 'none' })
      return
    }
    if (high < 40 || high > 300 || low < 20 || low > 200) {
      uni.showToast({ title: '血压数值不合理，请核对', icon: 'none' })
      return
    }
    if (high <= low) {
      uni.showToast({ title: '收缩压应高于舒张压', icon: 'none' })
      return
    }
    bpList.value.push({ ...base, val: `${high}-${low}` })
    bpHigh.value = ''
    bpLow.value = ''
  } else if (pickerType.value === 'sugar') {
    const val = Number(sugarVal.value)
    if (!sugarVal.value || isNaN(val) || val <= 0 || val > 40) {
      uni.showToast({ title: '请输入有效血糖值 (mmol/L)', icon: 'none' })
      return
    }
    sugarList.value.push({
      ...base,
      type: sugarType.value || '',
      val,
      remark: sugarRemark.value.trim()
    })
    sugarVal.value = ''
    sugarRemark.value = ''
  } else if (pickerType.value === 'urine') {
    const val = Number(urineVal.value)
    if (!urineVal.value || isNaN(val) || val <= 0) {
      uni.showToast({ title: '请输入尿量 (ml)', icon: 'none' })
      return
    }
    urineList.value.push({ ...base, val })
    urineVal.value = ''
  } else if (pickerType.value === 'laxative') {
    if (!laxativeTime.value.trim() || !laxativeName.value.trim()) {
      uni.showToast({ title: '请选择服药时间并填写药名', icon: 'none' })
      return
    }
    laxativeList.value.push({ ...base, time: laxativeTime.value.trim(), name: laxativeName.value.trim() })
    laxativeTime.value = currentTimeHHMM()
    laxativeName.value = ''
    laxativePanelVisible.value = false
  }

  if (closeAfter) {
    showPickerModal.value = false
  }
  uni.showToast({ title: `已记给 ${base.bedNo} ${base.patientName}`, icon: 'none' })
}

// 保存草稿
const handleSaveDraft = async () => {
  if (!isToday.value) {
    uni.showToast({ title: '只能保存当天的交班记录', icon: 'none' })
    return
  }
  await executeSave('DRAFT')
}

// 移动端交班：必须弹出选择接班人弹窗
const openSubmitHandoverModal = async () => {
  if (!isToday.value) {
    uni.showToast({ title: '只能提交当天的交班记录', icon: 'none' })
    return
  }
  await loadNurses()
  handoverNotesInput.value = handoverNotes.value || ''
  if (!selectedSuccessorNurse.value && nurseList.value.length > 0) {
    selectedSuccessorNurse.value = nurseList.value[0]
  }
  showSubmitModal.value = true
}

// 确认提交交班
const confirmSubmitHandover = async () => {
  if (!selectedSuccessorNurse.value) {
    uni.showToast({ title: '请选择接班护士', icon: 'none' })
    return
  }
  await executeSave(
    'SUBMITTED',
    selectedSuccessorNurse.value.id,
    selectedSuccessorNurse.value.realName,
    handoverNotesInput.value
  )
  showSubmitModal.value = false
}

// 执行接口保存
const executeSave = async (targetStatus, successorId = null, successorName = '', notes = '') => {
  saving.value = true
  try {
    const payload = {
      id: recordId.value,
      wardId: currentWardId.value,
      handoverDate: currentDate.value,
      shiftType: 'ALL_DAY',
      status: targetStatus,
      successorNurseId: successorId || successorNurseId.value,
      successorNurseName: successorName || successorNurseName.value,
      handoverNotes: notes || handoverNotes.value,
      leaveHospitalJson: JSON.stringify(leaveList.value),
      laxativeJson: JSON.stringify(laxativeList.value),
      temperatureAbnormalJson: JSON.stringify(tempList.value),
      bloodSugarJson: JSON.stringify(sugarList.value),
      bloodPressureJson: JSON.stringify(bpList.value),
      urineVolumeJson: JSON.stringify(urineList.value),
      specialCases: serializeTodosToSpecialCases(specialTodoList.value),
      pipeLevel1Json: JSON.stringify(pipes.level1),
      pipeMonitorJson: JSON.stringify(pipes.monitor),
      pipeMaintFluidJson: JSON.stringify(pipes.maint),
      pipeIvgJson: JSON.stringify(pipes.ivg),
      pipePiccJson: JSON.stringify(pipes.picc),
      pipeCvcJson: JSON.stringify(pipes.cvc),
      pipePortJson: JSON.stringify(pipes.port),
      pipeNasobiliaryJson: JSON.stringify(pipes.nasobiliary),
      pipeGastroDecompJson: JSON.stringify(pipes.gastro),
      pipeCatheterJson: JSON.stringify(pipes.catheter),
      pipeAbdomDrainJson: JSON.stringify(pipes.abdom),
      pipeOtherJson: JSON.stringify(pipes.other)
    }

    const id = await saveSpecialHandoverApi(payload)
    recordId.value = id
    recordStatus.value = targetStatus
    uni.showToast({
      title: targetStatus === 'SUBMITTED' ? '已提交交班，等待接班确认' : '已保存并同步至活页交班本',
      icon: 'success'
    })
    await loadData()
  } catch (e) {
  } finally {
    saving.value = false
  }
}

// 接班护士手写电子签名确认接班
const initSpecialSignCanvas = () => {
  const query = uni.createSelectorQuery().in(instance.proxy)
  query
    .select('#specialSignPad')
    .boundingClientRect((rect) => {
      if (!rect || !rect.width) return
      specialCanvasSize = { width: rect.width, height: rect.height, left: rect.left, top: rect.top }
      specialSignCtx = uni.createCanvasContext('specialSignPad', instance.proxy)
      specialSignCtx.setStrokeStyle('#111827')
      specialSignCtx.setLineWidth(3.5)
      specialSignCtx.setLineCap('round')
      specialSignCtx.setLineJoin('round')
    })
    .exec()
}

const specialPointOf = (e) => {
  const touch = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0])
  if (!touch) return null
  const x = touch.x !== undefined ? touch.x : touch.clientX - specialCanvasSize.left
  const y = touch.y !== undefined ? touch.y : touch.clientY - specialCanvasSize.top
  return { x, y }
}

const onSpecialSignStart = (e) => {
  if (!specialSignCtx) initSpecialSignCanvas()
  const p = specialPointOf(e)
  if (!p || !specialSignCtx) return
  specialDrawing = true
  specialLastPoint = p
  specialHasInk.value = true
  specialSignCtx.beginPath()
  specialSignCtx.arc(p.x, p.y, 1.8, 0, Math.PI * 2)
  specialSignCtx.fill()
  specialSignCtx.draw(true)
}

const onSpecialSignMove = (e) => {
  if (!specialDrawing || !specialSignCtx) return
  const p = specialPointOf(e)
  if (!p) return
  if (!specialLastPoint) {
    specialLastPoint = p
    return
  }
  specialSignCtx.beginPath()
  specialSignCtx.moveTo(specialLastPoint.x, specialLastPoint.y)
  specialSignCtx.lineTo(p.x, p.y)
  specialSignCtx.stroke()
  specialSignCtx.draw(true)
  specialLastPoint = p
}

const onSpecialSignEnd = () => {
  specialDrawing = false
  specialLastPoint = null
}

const clearSpecialSign = () => {
  if (!specialSignCtx) return
  specialSignCtx.clearRect(0, 0, specialCanvasSize.width || 9999, specialCanvasSize.height || 9999)
  specialSignCtx.draw()
  specialHasInk.value = false
  specialLastPoint = null
}

const exportSpecialSignature = () => {
  const w = Math.max(1, Math.round(specialCanvasSize.width || 300))
  const h = Math.max(1, Math.round(specialCanvasSize.height || 150))
  return new Promise((resolve, reject) => {
    uni.canvasToTempFilePath(
      {
        canvasId: 'specialSignPad',
        fileType: 'png',
        width: w,
        height: h,
        destWidth: w * 2,
        destHeight: h * 2,
        success: (res) => resolve(res.tempFilePath),
        fail: () => reject(new Error('签名生成失败，请重签后再试'))
      },
      instance.proxy
    )
  })
}

const handleConfirmDuty = async () => {
  signReceiverName.value = userStore.userInfo?.realName || successorNurseName.value || ''
  signAgreed.value = false
  specialHasInk.value = false
  specialSignCtx = null
  showSignModal.value = true
  await nextTick()
  setTimeout(initSpecialSignCanvas, 100)
}

const closeSignModal = () => {
  if (signSubmitting.value) return
  showSignModal.value = false
  specialSignCtx = null
  specialHasInk.value = false
}

const submitSpecialSign = async () => {
  if (signSubmitting.value) return
  if (!signReceiverName.value.trim()) {
    uni.showToast({ title: '请填写接班护士姓名', icon: 'none' })
    return
  }
  if (!specialHasInk.value) {
    uni.showToast({ title: '请先在签名框内手写签名', icon: 'none' })
    return
  }
  if (!signAgreed.value) {
    uni.showToast({ title: '请先勾选核对确认承诺', icon: 'none' })
    return
  }
  signSubmitting.value = true
  uni.showLoading({ title: '提交签名中', mask: true })
  try {
    const tempPath = await exportSpecialSignature()
    const signatureUrl = await uploadSignatureApi(tempPath)
    await confirmSpecialHandoverApi(recordId.value, {
      receiverName: signReceiverName.value.trim(),
      signatureUrl
    })
    uni.hideLoading()
    showSignModal.value = false
    uni.showToast({ title: '接班签名确认完成', icon: 'success' })
    await loadData()
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: e?.message || '接班确认失败，请重试', icon: 'none' })
  } finally {
    signSubmitting.value = false
  }
}

const previewSuccessorSignature = () => {
  if (!successorSignatureUrl.value) return
  uni.previewImage({
    urls: [successorSignatureUrl.value],
    current: successorSignatureUrl.value
  })
}

// 护士长核签
const handleSign = async () => {
  uni.showModal({
    title: '护士长核签',
    content: '确认核签并归档该交接表？归档后将锁定为只读。',
    confirmText: '核签归档',
    success: async (res) => {
      if (res.confirm) {
        try {
          await signSpecialHandoverApi(recordId.value)
          uni.showToast({ title: '核签归档成功', icon: 'success' })
          await loadData()
        } catch (e) {}
      }
    }
  })
}
</script>

<style scoped>
.special-record-container {
  padding: 20rpx;
  background-color: #f5f7fa;
  min-height: 100vh;
  box-sizing: border-box;
  padding-bottom: 140rpx;
}

.top-meta-card {
  background: #ffffff;
  padding: 24rpx;
  border-radius: 16rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 10rpx rgba(0, 0, 0, 0.04);
}

.date-ward-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.date-picker-wrap {
  display: flex;
  align-items: center;
  background: #eef3ff;
  padding: 10rpx 20rpx;
  border-radius: 30rpx;
}

.date-text {
  font-size: 28rpx;
  font-weight: bold;
  color: #1677ff;
}

.picker-arrow {
  font-size: 20rpx;
  margin-left: 8rpx;
  color: #1677ff;
}

.status-badge {
  font-size: 24rpx;
  padding: 8rpx 18rpx;
  border-radius: 30rpx;
  font-weight: 500;
}

.status-badge.draft {
  background: #f0f0f0;
  color: #595959;
}

.status-badge.submitted {
  background: #fff7e6;
  color: #d46b08;
}

.status-badge.confirmed {
  background: #f6ffed;
  color: #52c41a;
}

.status-badge.locked {
  background: #fff1f0;
  color: #cf1322;
}

.ward-desc-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
  margin-top: 12rpx;
}

.ward-desc {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  color: #8c8c8c;
  line-height: 1.4;
}

.history-entry-btn {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  white-space: nowrap;
  font-size: 24rpx;
  color: #1677ff;
  background: #f0f5ff;
  border: 1px solid #d6e4ff;
  padding: 6rpx 16rpx;
  border-radius: 24rpx;
  font-weight: 500;
}

/* 历史只读提示横幅 */
.history-mode-banner {
  background: #fffbe6;
  border: 1rpx solid #ffe58f;
  padding: 12rpx 16rpx;
  border-radius: 8rpx;
  margin-top: 14rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.banner-text {
  font-size: 22rpx;
  color: #d46b08;
  flex: 1;
}

.back-today-btn {
  background: #faad14;
  color: #ffffff;
  font-size: 20rpx;
  border-radius: 20rpx;
  padding: 0 16rpx;
  height: 44rpx;
  line-height: 44rpx;
  margin: 0;
}

/* 联动活页交班说明条 */
.sync-bed-sheet-tip {
  background: #eff6ff;
  border: 1rpx solid #bfdbfe;
  border-radius: 10rpx;
  padding: 12rpx 16rpx;
  margin-top: 14rpx;
  font-size: 22rpx;
  color: #1d4ed8;
  line-height: 1.5;
}

/* 交接双方留痕信息条 */
.handover-flow-info {
  display: flex;
  align-items: center;
  background: #f8faff;
  border: 1rpx solid #e6f0ff;
  border-radius: 10rpx;
  padding: 14rpx 18rpx;
  margin-top: 16rpx;
}

.flow-col {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.f-label {
  font-size: 20rpx;
  color: #8c8c8c;
}

.f-val {
  font-size: 26rpx;
  font-weight: bold;
  color: #262626;
  margin-top: 2rpx;
}

.f-time {
  font-size: 20rpx;
  color: #909399;
}

.f-status {
  font-size: 20rpx;
  margin-top: 2rpx;
}

.f-status.pending {
  color: #fa8c16;
  font-weight: 500;
}

.f-status.confirmed {
  color: #52c41a;
  font-weight: bold;
}

.flow-arrow {
  color: #bfbfbf;
  font-size: 28rpx;
  padding: 0 16rpx;
}

.handover-notes-box {
  background: #fffdf5;
  border-left: 6rpx solid #faad14;
  padding: 10rpx 14rpx;
  margin-top: 12rpx;
  border-radius: 4rpx;
  font-size: 22rpx;
}

.notes-tag {
  color: #d46b08;
  font-weight: bold;
  margin-right: 8rpx;
}

.notes-content {
  color: #595959;
}

.tab-segment {
  display: flex;
  background: #eef0f4;
  border-radius: 12rpx;
  padding: 6rpx;
  margin-bottom: 20rpx;
}

.tab-btn {
  flex: 1;
  text-align: center;
  padding: 16rpx 0;
  font-size: 28rpx;
  color: #595959;
  border-radius: 8rpx;
}

.tab-btn.active {
  background: #ffffff;
  color: #1677ff;
  font-weight: bold;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.06);
}

.group-box {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
}

.group-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}

.group-title {
  font-size: 28rpx;
  font-weight: bold;
  color: #262626;
}

.add-text {
  font-size: 24rpx;
  color: #1677ff;
  font-weight: 500;
}

.tags-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.chip {
  background: #f0f7ff;
  border: 1rpx solid #bae0ff;
  border-radius: 8rpx;
  padding: 8rpx 16rpx;
  font-size: 26rpx;
  color: #1677ff;
  display: flex;
  align-items: center;
}

.chip.warn {
  background: #fffbe6;
  border-color: #ffe58f;
  color: #d46b08;
}

.close-x {
  margin-left: 10rpx;
  font-size: 28rpx;
  color: #999;
}

.empty-hint {
  font-size: 24rpx;
  color: #bfbfbf;
  padding: 8rpx 0;
}

.items-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.item-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #fafafa;
  border-radius: 8rpx;
  padding: 12rpx 16rpx;
  font-size: 26rpx;
}

.item-bed {
  font-weight: bold;
  color: #262626;
}

.item-detail {
  color: #1677ff;
}

.todo-counter {
  font-size: 24rpx;
  color: #1677ff;
  font-weight: 500;
}

.todo-input-row {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-bottom: 18rpx;
}

.todo-input {
  flex: 1;
  height: 72rpx;
  background: #f5f7fa;
  border-radius: 10rpx;
  padding: 0 20rpx;
  font-size: 26rpx;
  color: #1f2329;
}

.todo-add-btn {
  height: 72rpx;
  line-height: 72rpx;
  padding: 0 24rpx;
  background: #1677ff;
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 500;
  border-radius: 10rpx;
  flex-shrink: 0;
}

.todo-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.todo-item {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  padding: 16rpx 18rpx;
  background: #f8faff;
  border: 1rpx solid #e8eef8;
  border-radius: 12rpx;
}

.todo-check {
  width: 36rpx;
  height: 36rpx;
  margin-top: 2rpx;
  border-radius: 8rpx;
  border: 2rpx solid #1677ff;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.todo-check.checked {
  background: #1677ff;
  border-color: #1677ff;
}

.todo-check-icon {
  font-size: 24rpx;
  color: #ffffff;
  font-weight: 700;
  line-height: 1;
}

.todo-text {
  flex: 1;
  font-size: 28rpx;
  line-height: 1.5;
  color: #1f2329;
  word-break: break-all;
}

.todo-text.done {
  text-decoration: line-through;
  color: #434c59;
}

.todo-del {
  font-size: 34rpx;
  color: #8c96a5;
  padding: 0 8rpx;
  line-height: 1.2;
  flex-shrink: 0;
}

.locked-text {
  font-size: 26rpx;
  color: #595959;
  line-height: 1.6;
}

.pipe-hint-banner {
  font-size: 22rpx;
  color: #1677ff;
  background: #e6f4ff;
  padding: 14rpx;
  border-radius: 8rpx;
  margin-bottom: 20rpx;
}

/* 弹窗通用 */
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

.picker-panel,
.modal-box {
  background: #ffffff;
  width: 86%;
  max-height: 85vh;
  overflow-y: auto;
  border-radius: 20rpx;
  padding: 32rpx;
  box-sizing: border-box;
}

.maint-drug-picker-wrap {
  margin-top: 14rpx;
  width: 100%;
}

.matrix-btn.has-maint {
  border-color: #52c41a;
  background: #f6ffed;
}

.matrix-btn.has-maint.active {
  background: #1677ff;
  border-color: #1677ff;
}

.manual-drug-box {
  margin-top: 16rpx;
  padding: 14rpx;
  background: #fafafa;
  border: 1rpx dashed #d9d9d9;
  border-radius: 10rpx;
}

.manual-drug-label {
  display: block;
  font-size: 22rpx;
  color: #64748b;
  margin-bottom: 10rpx;
}

.manual-drug-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.manual-name-input {
  flex: 1.8;
  min-width: 0;
}

.manual-dose-input {
  flex: 1;
  min-width: 0;
}

.manual-unit-input {
  width: 84rpx;
  flex-shrink: 0;
  text-align: center;
}

.manual-add-btn {
  padding: 0 16rpx;
  height: 68rpx;
  line-height: 68rpx;
  background: #1677ff;
  color: #ffffff;
  font-size: 23rpx;
  font-weight: 600;
  border-radius: 8rpx;
  flex-shrink: 0;
}

.delete-maint-btn {
  background: #fff1f0;
  color: #cf1322;
  border: 1rpx solid #ffa39e;
  border-radius: 12rpx;
  font-size: 26rpx;
  padding: 0 24rpx;
  height: 76rpx;
  line-height: 76rpx;
  margin: 0;
}

.submit-modal-panel {
  max-height: 85vh;
}

.picker-header,
.submit-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}

.picker-title,
.submit-modal-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #262626;
}

.picker-close,
.modal-close {
  font-size: 36rpx;
  color: #909399;
  padding: 8rpx;
}

.picker-sub {
  font-size: 24rpx;
  color: #8c8c8c;
  margin-bottom: 12rpx;
}

.selected-tip {
  color: #1677ff;
  font-weight: bold;
}

.bed-matrix {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  max-height: 240rpx;
  overflow-y: auto;
}

.matrix-btn {
  border: 1rpx solid #dcdfe6;
  border-radius: 8rpx;
  padding: 8rpx 16rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 100rpx;
}

.matrix-btn.active {
  border-color: #1677ff;
  background: #e6f4ff;
}

.matrix-btn .b-no {
  font-size: 24rpx;
  font-weight: bold;
  color: #1677ff;
}

.matrix-btn .b-name {
  font-size: 20rpx;
  color: #595959;
}

.input-row {
  display: flex;
  align-items: center;
}

.val-input {
  background: #f5f7fa;
  height: 72rpx;
  border-radius: 8rpx;
  padding: 0 16rpx;
  font-size: 28rpx;
  box-sizing: border-box;
}

.bp-input-row {
  display: flex;
  align-items: center;
  width: 100%;
}

.bp-input {
  flex: 1;
  min-width: 0;
  text-align: center;
  padding: 0 12rpx;
}

.bp-ph {
  font-size: 24rpx;
  color: #94a3b8;
}

.bp-sep {
  margin: 0 12rpx;
  font-size: 28rpx;
  color: #64748b;
  font-weight: 600;
  flex-shrink: 0;
}

/* 泻药登记：时间选择 + 字典联想 */
.lax-box {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.lax-time-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  flex-wrap: wrap;
}

.lax-time-picker {
  display: inline-flex;
  align-items: center;
  gap: 12rpx;
  height: 68rpx;
  padding: 0 20rpx;
  background: #f0f7ff;
  border: 1rpx solid #bfdbfe;
  border-radius: 12rpx;
}

.lax-time-label {
  font-size: 24rpx;
  color: #64748b;
}

.lax-time-val {
  font-size: 28rpx;
  font-weight: 700;
  color: #1677ff;
}

.lax-quick-times {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.lax-q-chip {
  padding: 8rpx 14rpx;
  font-size: 22rpx;
  color: #475569;
  background: #f1f5f9;
  border-radius: 20rpx;
}

.lax-q-chip.active {
  background: #1677ff;
  color: #ffffff;
  font-weight: 600;
}

.lax-drug-wrap {
  position: relative;
}

.lax-drug-input-box {
  display: flex;
  align-items: center;
  background: #f5f7fa;
  border: 1rpx solid #e2e8f0;
  border-radius: 12rpx;
  height: 76rpx;
  padding: 0 18rpx;
  box-sizing: border-box;
}

.lax-drug-input {
  flex: 1;
  min-width: 0;
  font-size: 27rpx;
  color: #1e293b;
}

.lax-clear {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  background: #cbd5e1;
  color: #ffffff;
  font-size: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-left: 10rpx;
}

.lax-suggest-panel {
  margin-top: 10rpx;
  background: #ffffff;
  border: 1rpx solid #e2e8f0;
  border-radius: 14rpx;
  overflow: hidden;
  box-shadow: 0 6rpx 18rpx rgba(15, 23, 42, 0.08);
}

.lax-suggest-scroll {
  max-height: 220rpx;
}

.lax-suggest-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 16rpx 20rpx;
  border-bottom: 1rpx solid #f1f5f9;
}

.lax-suggest-item:last-child {
  border-bottom: none;
}

.lax-s-main {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 10rpx;
  flex: 1;
  min-width: 0;
}

.lax-s-name {
  font-size: 26rpx;
  font-weight: 600;
  color: #1e293b;
}

.lax-s-spec {
  font-size: 22rpx;
  color: #64748b;
}

.lax-s-tag {
  font-size: 20rpx;
  color: #cf1322;
  background: #fff1f0;
  border: 1rpx solid #ffa39e;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  flex-shrink: 0;
}

.lax-suggest-empty,
.lax-suggest-loading {
  padding: 20rpx;
  text-align: center;
  font-size: 23rpx;
  color: #94a3b8;
}

.lax-add-dict-btn {
  padding: 16rpx 20rpx;
  background: #eff6ff;
  border-top: 1rpx solid #dbeafe;
  font-size: 24rpx;
  font-weight: 600;
  color: #1677ff;
  text-align: center;
}

.quick-chips {
  display: flex;
  gap: 10rpx;
  margin-left: 16rpx;
}

.q-chip {
  background: #e6f4ff;
  color: #1677ff;
  font-size: 22rpx;
  padding: 6rpx 14rpx;
  border-radius: 6rpx;
}

.input-row-col {
  display: flex;
  flex-direction: column;
}

.picker-trigger-box {
  background: #f5f7fa;
  height: 72rpx;
  border-radius: 8rpx;
  padding: 0 16rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.picker-t-label {
  font-size: 26rpx;
  color: #595959;
}

.picker-t-val {
  font-size: 28rpx;
  color: #1677ff;
  font-weight: 500;
}

.picker-actions {
  margin-top: 32rpx;
  display: flex;
  gap: 20rpx;
}

.continue-btn {
  flex: 1;
  background: #f0f7ff;
  color: #1677ff;
  border: 1rpx solid #91caff;
  border-radius: 44rpx;
  font-size: 30rpx;
  font-weight: 500;
}

.confirm-btn {
  flex: 1;
  background: #1677ff;
  color: #ffffff;
  font-size: 28rpx;
  border-radius: 36rpx;
}

/* 交班提交选择接班人样式 */
.submit-info-row {
  display: flex;
  align-items: center;
  background: #f5f7fa;
  padding: 14rpx 18rpx;
  border-radius: 8rpx;
  margin-bottom: 20rpx;
}

.s-label {
  font-size: 26rpx;
  color: #595959;
  margin-right: 12rpx;
}

.s-label.required {
  color: #303133;
  font-weight: bold;
  display: block;
  margin-bottom: 12rpx;
}

.s-val {
  font-size: 28rpx;
  color: #1677ff;
  font-weight: bold;
}

.submit-form-item {
  margin-bottom: 24rpx;
}

.nurse-select-matrix {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  max-height: 220rpx;
  overflow-y: auto;
}

.nurse-chip {
  border: 1rpx solid #dcdfe6;
  border-radius: 10rpx;
  padding: 10rpx 18rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 120rpx;
  background: #fafafa;
}

.nurse-chip.active {
  border-color: #1677ff;
  background: #e6f4ff;
}

.nurse-chip .n-name {
  font-size: 26rpx;
  font-weight: bold;
  color: #262626;
}

.nurse-chip.active .n-name {
  color: #1677ff;
}

.nurse-chip .n-job {
  font-size: 20rpx;
  color: #8c8c8c;
}

.submit-notes-input {
  width: 100%;
  height: 140rpx;
  background: #f5f7fa;
  border-radius: 8rpx;
  padding: 14rpx;
  box-sizing: border-box;
  font-size: 26rpx;
}

.modal-btns {
  display: flex;
  gap: 20rpx;
  margin-top: 24rpx;
}

.m-btn {
  flex: 1;
  height: 76rpx;
  line-height: 76rpx;
  font-size: 28rpx;
  border-radius: 38rpx;
}

.m-btn.cancel {
  background: #f5f5f5;
  color: #595959;
}

.m-btn.confirm-submit {
  background: #1677ff;
  color: #ffffff;
}

/* 底部操作栏 */
.bottom-action-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: #ffffff;
  padding: 16rpx 24rpx;
  box-shadow: 0 -2rpx 10rpx rgba(0, 0, 0, 0.05);
  display: flex;
  gap: 16rpx;
  z-index: 99;
}

.action-btn {
  flex: 1;
  height: 80rpx;
  line-height: 80rpx;
  border-radius: 40rpx;
  font-size: 28rpx;
  font-weight: 500;
}

.action-btn.draft {
  background: #f0f2f5;
  color: #595959;
}

.action-btn.submit {
  background: #1677ff;
  color: #ffffff;
}

.action-btn.confirm-duty {
  background: #52c41a;
  color: #ffffff;
}

.action-btn.sign {
  background: #ff4d4f;
  color: #ffffff;
}

.action-btn.back-today-action {
  background: #faad14;
  color: #ffffff;
}

.sign-preview-bar {
  margin-top: 16rpx;
  padding: 14rpx 20rpx;
  border-radius: 14rpx;
  background: #f0fdf4;
  border: 1rpx solid #bbf7d0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.sign-preview-meta {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}
.sign-preview-label {
  font-size: 26rpx;
  font-weight: 600;
  color: #166534;
}
.sign-preview-sub {
  font-size: 22rpx;
  color: #4ade80;
}
.sign-preview-img {
  width: 220rpx;
  height: 84rpx;
  background: #ffffff;
  border: 1rpx solid #dcfce7;
  border-radius: 8rpx;
}

.sign-modal-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(15, 23, 42, 0.55);
  z-index: 999;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.sign-modal-card {
  width: 100%;
  background: #ffffff;
  border-radius: 28rpx 28rpx 0 0;
  padding: 28rpx 28rpx calc(32rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.sign-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}
.sign-modal-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #111827;
}
.sign-modal-close {
  font-size: 32rpx;
  color: #9ca3af;
  padding: 6rpx 12rpx;
}
.sign-field {
  margin-bottom: 20rpx;
}
.sign-field-label {
  font-size: 26rpx;
  font-weight: 600;
  color: #374151;
}
.sign-name-input {
  margin-top: 10rpx;
  height: 76rpx;
  padding: 0 20rpx;
  border-radius: 12rpx;
  border: 1rpx solid #d1d5db;
  background: #f9fafb;
  font-size: 28rpx;
  color: #111827;
}
.sign-pad-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10rpx;
}
.sign-clear-btn {
  font-size: 26rpx;
  color: #2563eb;
  padding: 4rpx 12rpx;
}
.sign-pad-box {
  position: relative;
  width: 100%;
  height: 300rpx;
  border: 2rpx dashed #93c5fd;
  border-radius: 14rpx;
  background: #f8fafc;
  overflow: hidden;
}
.sign-canvas {
  width: 100%;
  height: 100%;
}
.sign-pad-placeholder {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  font-size: 26rpx;
  color: #94a3b8;
  pointer-events: none;
}
.sign-agree-row {
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
  margin-top: 20rpx;
}
.sign-checkbox {
  width: 34rpx;
  height: 34rpx;
  border-radius: 8rpx;
  border: 2rpx solid #94a3b8;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  color: #ffffff;
  flex-shrink: 0;
  margin-top: 2rpx;
}
.sign-checkbox.checked {
  background: #16a34a;
  border-color: #16a34a;
}
.sign-agree-text {
  font-size: 24rpx;
  line-height: 1.5;
  color: #4b5563;
}
.sign-modal-actions {
  display: flex;
  gap: 18rpx;
  margin-top: 24rpx;
}
.sign-btn {
  flex: 1;
  height: 82rpx;
  line-height: 82rpx;
  border-radius: 41rpx;
  font-size: 28rpx;
  font-weight: 600;
}
.sign-btn.cancel {
  background: #f3f4f6;
  color: #4b5563;
}
.sign-btn.submit {
  background: #16a34a;
  color: #ffffff;
}
.sugar-box {
  display: flex;
  flex-direction: column;
}
.sugar-val-row {
  display: flex;
  align-items: center;
}
.sugar-ref-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 12rpx;
}
.sugar-ref-chip {
  padding: 6rpx 14rpx;
  border-radius: 999rpx;
  font-size: 21rpx;
  color: #475569;
  background: #f1f5f9;
  border: 1rpx solid #e2e8f0;
}
.sugar-ref-chip.active {
  background: #e0f2fe;
  color: #0284c7;
  border-color: #7dd3fc;
  font-weight: 600;
}
.sugar-warn-tip {
  margin-top: 10rpx;
  padding: 10rpx 14rpx;
  border-radius: 10rpx;
  background: #fff7ed;
  border: 1rpx solid #fed7aa;
  font-size: 21rpx;
  color: #c2410c;
  line-height: 1.4;
}
</style>
