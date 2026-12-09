<template>
  <view class="container">
    <!-- 未登录/未绑定：合规游客浏览态，先展示核心功能与临床参考规范，用户自主选择登录 -->
    <view class="guest-home" v-if="!userStore.token || !userStore.isBound">
      <view class="guest-hero">
        <view class="guest-hero-top">
          <view class="guest-logo">
            <AppIcon name="droplet" :size="52" color="#FFFFFF" />
          </view>
          <view class="guest-hero-info">
            <text class="guest-title">夜婷护记</text>
            <text class="guest-subtitle">住院病患液体平衡监测与 24h 出入量记录工作台</text>
          </view>
        </view>
        <view class="guest-action-row">
          <button
            v-if="!userStore.token"
            class="guest-login-btn"
            @tap="goToLoginFromGuest"
          >登录 / 绑定临床身份</button>
          <button
            v-else
            class="guest-login-btn"
            @tap="goToBindFromGuest"
          >前往绑定工号或病床</button>
          <button class="guest-guide-btn" @tap="showClinicalGuideModal">查看监测规范</button>
        </view>
      </view>

      <!-- 核心临床功能概览 -->
      <view class="guest-card">
        <view class="guest-card-title">核心护理功能</view>
        <view class="guest-feature-grid">
          <view class="guest-feature-item" @tap="handleGuestFeatureTap">
            <view class="gf-icon-box"><AppIcon name="droplet" :size="36" color="#2B6DE5" /></view>
            <text class="gf-name">24h 出入量录入</text>
            <text class="gf-desc">饮水、输液、尿量、引流液快捷记账</text>
          </view>
          <view class="guest-feature-item" @tap="handleGuestFeatureTap">
            <view class="gf-icon-box gf-icon-box--warn"><AppIcon name="alert-triangle" :size="36" color="#FAAD14" /></view>
            <text class="gf-name">液体平衡预警</text>
            <text class="gf-desc">少尿、无尿及出入失衡自动标红提醒</text>
          </view>
          <view class="guest-feature-item" @tap="handleGuestFeatureTap">
            <view class="gf-icon-box"><AppIcon name="calendar" :size="36" color="#2B6DE5" /></view>
            <text class="gf-name">排班与补液监护</text>
            <text class="gf-desc">病区班次查询与输液进度实时跟踪</text>
          </view>
          <view class="guest-feature-item" @tap="handleGuestFeatureTap">
            <view class="gf-icon-box"><AppIcon name="book-open" :size="36" color="#2B6DE5" /></view>
            <text class="gf-name">活页交接班</text>
            <text class="gf-desc">特殊事项汇总、接班签名留痕追溯</text>
          </view>
        </view>
      </view>

      <!-- 无需登录即可查阅的临床 24h 液体平衡参考标准 -->
      <view class="guest-card">
        <view class="guest-card-title">临床 24h 液体平衡参考标准</view>
        <view class="guest-ref-list">
          <view class="guest-ref-item">
            <text class="ref-tag ok">正常成人尿量</text>
            <text class="ref-val">1000 ~ 2000 ml / 24h（约 40 ~ 80 ml/h）</text>
          </view>
          <view class="guest-ref-item">
            <text class="ref-tag warn">少尿警戒线</text>
            <text class="ref-val">24h 尿量低于 400 ml 或每小时低于 17 ml</text>
          </view>
          <view class="guest-ref-item">
            <text class="ref-tag danger">无尿危急值</text>
            <text class="ref-val">24h 尿量低于 100 ml，需立即报告主管医师</text>
          </view>
          <view class="guest-ref-item">
            <text class="ref-tag info">净平衡计算</text>
            <text class="ref-val">24h 总入量（输液+饮水+鼻饲） − 24h 总出量（尿+引流+大便+呕吐）</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 已登录且已绑定：正式病房工作台 -->
    <template v-else>
    <SubscribeBanner />
    <!-- 顶部病房选择与病区看板 -->
    <view class="header-card">
      <view class="top-meta">
        <view class="ward-selector" @tap="openWardPicker">
          <text class="ward-name">{{ currentWard?.wardName || '选择病区' }}</text>
          <AppIcon name="chevron-down" :size="28" color="rgba(255,255,255,0.88)" />
        </view>
        <view class="header-actions">
          <view class="add-patient-btn" @tap.stop="openAddPatientModal">
            <AppIcon name="plus" :size="26" color="#2B6DE5" />
            <text>建档</text>
          </view>
          <view class="role-pill" :class="userStore.isHeadNurse ? 'head' : 'nurse'">
            {{ userStore.isHeadNurse ? '护士长视图' : '护士工作台' }}
          </view>
        </view>
      </view>

      <view class="stats-row" v-if="overview">
        <view class="stat-item clickable" @tap="toggleHeaderScope">
          <text class="stat-num u-num">{{ headerPatientCount }}</text>
          <text class="stat-label">{{ headerPatientLabel }}</text>
        </view>
        <view class="stat-item">
          <text class="stat-num u-num color-in">{{ headerIntake }}</text>
          <text class="stat-label">{{ isWardScope ? '今日总入(ml)' : '我负责入(ml)' }}</text>
        </view>
        <view class="stat-item">
          <text class="stat-num u-num color-out">{{ headerOutput }}</text>
          <text class="stat-label">{{ isWardScope ? '今日总出(ml)' : '我负责出(ml)' }}</text>
        </view>
        <view class="stat-item clickable" @tap="patientFilterScope = 'abnormal'">
          <text class="stat-num u-num color-danger">{{ overview.abnormalCount || 0 }}</text>
          <text class="stat-label">异常报警</text>
        </view>
      </view>

      <!-- 漏记哨兵：没有数据，整个系统就没有价值，这条必须最显眼 -->
      <view class="missed-banner" v-if="missedPatientsCount > 0" @tap="toggleMissedFilter">
        <AppIcon name="rich-clock" :size="34" class="missed-icon-svg" />
        <text class="missed-text">{{ missedBannerText }}</text>
        <view class="missed-action-wrap">
          <text class="missed-action">{{ patientFilterScope === 'missed' ? '取消筛选' : '查看名单' }}</text>
          <AppIcon v-if="patientFilterScope !== 'missed'" name="chevron-right" :size="24" color="#D48806" />
        </view>
      </view>

      <!-- 患者反馈：数据错了要核对，症状上报更要立刻看 -->
      <view class="correction-banner" v-if="correctionList.length > 0" @tap="showCorrectionModal = true">
        <AppIcon :name="symptomCount > 0 ? 'alert-triangle' : 'pen'" :size="28" color="#FA5151" class="correction-icon-svg" />
        <text class="correction-text">{{ correctionBannerText }}</text>
        <view class="correction-action-wrap">
          <text class="correction-action">去处理</text>
          <AppIcon name="chevron-right" :size="24" color="#FA5151" />
        </view>
      </view>

      <!-- 弱网离线队列：让护士知道记录没有丢，支持查看失败原因与手动补传 -->
      <view class="offline-bar" v-if="offlinePending > 0" @tap="openOfflineModal">
        <view class="offline-left">
          <AppIcon name="clock" :size="26" color="#2B6DE5" />
          <text class="offline-text">
            {{ offlinePending }} 条离线记录待处理{{ offlineFailed > 0 ? `（含 ${offlineFailed} 条失败）` : '' }}
          </text>
        </view>
        <view class="offline-right">
          <text class="offline-retry">查看/同步</text>
          <AppIcon name="chevron-right" :size="22" color="#2B6DE5" />
        </view>
      </view>

      <!-- 快捷入口金刚区：我的排班 / 补液监护 / 活页交班本 / 接班签名 / 特殊交接本 -->
      <view class="quick-feature-bar">
        <view class="feature-capsule schedule" @tap="goToSchedule">
          <view class="capsule-icon-wrap">
            <AppIcon name="rich-schedule" :size="44" />
          </view>
          <text class="capsule-text">我的排班</text>
        </view>
        <view class="feature-capsule" @tap="goToInfusionList">
          <view class="capsule-icon-wrap">
            <AppIcon name="rich-infusion" :size="44" />
          </view>
          <text class="capsule-text">补液监护</text>
        </view>
        <view class="feature-capsule handover" @tap="goToBedSheet">
          <view class="capsule-icon-wrap">
            <AppIcon name="rich-handover" :size="44" />
          </view>
          <text class="capsule-text">活页交班</text>
        </view>
        <view class="feature-capsule sign" @tap="goToShiftReceive">
          <view class="capsule-icon-wrap">
            <AppIcon name="rich-sign" :size="44" />
          </view>
          <text class="capsule-text">接班签名</text>
          <text class="capsule-badge" v-if="pendingHandoverCount > 0">{{ pendingHandoverCount }}</text>
        </view>
        <view class="feature-capsule" @tap="goToSpecialHandover">
          <view class="capsule-icon-wrap">
            <AppIcon name="rich-special" :size="44" />
          </view>
          <text class="capsule-text">特殊事项</text>
        </view>
      </view>
    </view>

    <!-- 护士长专属管理操作栏 -->
    <view class="admin-action-bar" v-if="userStore.isHeadNurse">
      <view class="bar-header-row">
        <text class="bar-title">科室管理工作台</text>
        <button class="m-btn small nurse-manage-btn" @tap="goToNurseManage">
          <AppIcon name="user" :size="24" color="#2B6DE5" />
          <text>护士管理与排班</text>
        </button>
      </view>
      <view class="admin-btns">
        <button class="m-btn small outline" @tap="showAddWardModal = true">+ 新建病房</button>
        <button class="m-btn small outline" @tap="openAddBedModal">+ 新建床位</button>
      </view>
    </view>

    <!-- 护士当班管辖床位状态条（支持随时换班/认领床位） -->
    <view class="duty-bar-card" v-if="!userStore.isHeadNurse">
      <view class="duty-bar-left">
        <view class="duty-badge-row">
          <AppIcon name="rich-stethoscope" :size="32" />
          <text class="duty-badge">当班管辖</text>
        </view>
        <text class="duty-text" v-if="myDutyBedNos.length > 0">
          已认领 <text class="duty-num u-num">{{ myDutyBedNos.length }}</text> 床
        </text>
        <view class="duty-empty-row" v-else>
          <AppIcon name="alert-triangle" :size="24" color="#FAAD14" />
          <text class="duty-text empty">暂未认领床位，请点击右侧选择</text>
        </view>
      </view>
      <view class="duty-bar-btns">
        <button class="duty-manage-btn" size="mini" @tap="openDutyBedModal">
          {{ myDutyBedNos.length > 0 ? '调整床位' : '+ 认领床位' }}
        </button>
      </view>
    </view>

    <!-- 待目标责任护士确认的转科申请（当日高亮提示） -->
    <view class="transfer-confirm-banner" v-if="pendingConfirmList.length > 0">
      <view class="tcb-header">
        <view class="tcb-badge-row">
          <AppIcon name="rich-bell" :size="32" />
          <text class="tcb-badge">待确认转科 ({{ pendingConfirmList.length }})</text>
        </view>
        <text class="tcb-hint">目标床位已有患者或责任护士，请手动确认接收</text>
      </view>
      <view
        v-for="item in pendingConfirmList"
        :key="item.id"
        :class="['tcb-item', item.isForMe ? 'highlight-me' : '']"
        @tap="openConfirmTransferModal(item)"
      >
        <view class="tcb-item-main">
          <text class="tcb-patient">{{ item.patientName }}（{{ item.fromWardName }} {{ item.fromBedNo }} → {{ item.toBedNo }}）</text>
          <text class="tcb-sub">原因：{{ item.reasonText }}{{ item.confirmNurseName ? ` · 责任护士：${item.confirmNurseName}` : '' }}</text>
        </view>
        <view class="tcb-action-btn" v-if="item.isForMe">
          <text>去确认</text>
          <AppIcon name="chevron-right" :size="22" color="#FFFFFF" />
        </view>
        <view class="tcb-wait-tag" v-else>待对方确认</view>
      </view>
    </view>

    <!-- 三层分组头部：1. 胶囊 Tab 栏 + 统一数字角标 -->
    <view class="section-header">
      <view class="tab-switch-row">
        <view 
          v-if="!userStore.isHeadNurse"
          :class="['scope-tab', patientFilterScope === 'my' ? 'active' : '']"
          @tap="switchScope('my')"
        >
          <text class="tab-label">我管辖</text>
          <text class="tab-badge">{{ myPatientsCount }}</text>
        </view>
        <view 
          :class="['scope-tab', patientFilterScope === 'all' ? 'active' : '']"
          @tap="switchScope('all')"
        >
          <text class="tab-label">{{ userStore.isHeadNurse ? '全部病患' : '全部' }}</text>
          <text class="tab-badge">{{ allPatientsCount }}</text>
        </view>
        <view 
          :class="['scope-tab', 'tab-alert', patientFilterScope === 'abnormal' ? 'active alert-active' : '']"
          @tap="switchScope('abnormal')"
        >
          <text class="tab-label">异常</text>
          <text :class="['tab-badge', 'badge-alert', abnormalPatientsCount > 0 ? 'has-alert' : '']">{{ abnormalPatientsCount }}</text>
        </view>
        <view
          :class="['scope-tab', patientFilterScope === 'discharged_today' ? 'active' : '']"
          @tap="switchScope('discharged_today')"
        >
          <text class="tab-label">今出区</text>
        </view>
        <view
          :class="['scope-tab', patientFilterScope === 'discharged_month' ? 'active' : '']"
          @tap="switchScope('discharged_month')"
        >
          <text class="tab-label">全出区</text>
        </view>
      </view>
    </view>

    <!-- 2. 融合式搜索 + 筛选条 -->
    <view class="filter-bar">
      <view class="search-box">
        <AppIcon name="search" :size="30" color="#999999" class="search-icon-svg" />
        <input
          class="search-input"
          v-model="keyword"
          type="text"
          confirm-type="search"
          placeholder="搜索姓名 / 床号 / 住院号"
          placeholder-class="search-ph"
        />
        <view class="search-clear" v-if="keyword" @tap="keyword = ''">
          <AppIcon name="close" :size="24" color="#999999" />
        </view>
        <view class="search-divider" v-if="!isDischargedScope"></view>
        <view
          v-if="!isDischargedScope"
          :class="['filter-entry', (filterPanelOpen || activeFilterCount > 0) ? 'active' : '']"
          hover-class="filter-entry-hover"
          @tap="filterPanelOpen = !filterPanelOpen"
        >
          <text class="fe-text">筛选</text>
          <text class="fe-badge" v-if="activeFilterCount > 0">{{ activeFilterCount }}</text>
          <AppIcon :name="filterPanelOpen ? 'chevron-up' : 'chevron-down'" :size="22" :color="(filterPanelOpen || activeFilterCount > 0) ? '#2B6DE5' : '#666666'" />
        </view>
      </view>
    </view>

    <!-- 已选条件摘要：面板收起时仍能一眼看出列表为什么变短，单个条件可撤 -->
    <view class="active-filters" v-if="!filterPanelOpen && activeFilterChips.length > 0">
      <view
        class="af-chip"
        v-for="c in activeFilterChips"
        :key="c.key"
        hover-class="af-chip-hover"
        @tap="clearFilter(c.key)"
      >
        <text>{{ c.text }}</text>
        <AppIcon name="close" :size="20" color="#2B6DE5" />
      </view>
      <text class="af-reset" @tap="resetFilters">清空</text>
    </view>

    <!-- 筛选面板 -->
    <view class="filter-panel" v-if="filterPanelOpen">
      <view class="fp-group">
        <view class="fp-head">
          <text class="fp-title">出入量范围</text>
          <text class="fp-hint">今日累计 · 单选</text>
        </view>
        <view class="fp-chips">
          <view
            v-for="o in ioRangeOptions"
            :key="o.value"
            :class="['fp-chip', filters.ioRange === o.value ? 'on' : '']"
            hover-class="fp-chip-hover"
            @tap="setIoRange(o.value)"
          >
            <text>{{ o.label }}</text>
            <text class="fp-num" v-if="o.value === 'NONE_RECORD' && noRecordCount > 0">{{ noRecordCount }}</text>
          </view>
        </view>
      </view>

      <view class="fp-group">
        <view class="fp-head">
          <text class="fp-title">护理级别</text>
          <text class="fp-hint">选一级后可加附加状态</text>
        </view>
        <view class="fp-chips">
          <view
            v-for="o in nursingFilterOptions"
            :key="o.value"
            :class="['fp-chip', 'fp-chip--even', filters.nursingLevel === o.value ? 'on' : '']"
            hover-class="fp-chip-hover"
            @tap="setNursingFilter(o.value)"
          >{{ o.label }}</view>
        </view>
        <!-- 附加状态只属于一级护理（后端字段仅对 LEVEL_1 生效），所以做成下钻而不是平铺 -->
        <view class="fp-sub" v-if="filters.nursingLevel === 'LEVEL_1'">
          <text class="fp-sub-title">一级护理附加状态 · 单选</text>
          <view class="fp-chips">
            <view
              v-for="o in careFlagOptions"
              :key="o.value"
              :class="['fp-chip', filters.careFlag === o.value ? 'on' : '', filters.careFlag === o.value ? o.tone : '']"
              hover-class="fp-chip-hover"
              @tap="setCareFlag(o.value)"
            >{{ o.label }}</view>
          </view>
        </view>
      </view>

      <view class="fp-group fp-group--last">
        <view class="fp-head">
          <text class="fp-title">责任护士</text>
          <text class="fp-hint">{{ filters.nurseNames.length ? `已选 ${filters.nurseNames.length} 人` : '可多选' }}</text>
        </view>
        <view class="fp-nurses" v-if="wardNurseChips.length > 0 || unassignedCount > 0">
          <view
            v-for="n in wardNurseChips"
            :key="n.name"
            :class="['fp-chip', filters.nurseNames.includes(n.name) ? 'on' : '']"
            hover-class="fp-chip-hover"
            @tap="toggleNurse(n.name)"
          >
            <text>{{ n.name }}</text>
            <text class="fp-num">{{ n.count }}</text>
          </view>
          <view
            :class="['fp-chip', filters.nurseNames.includes(UNASSIGNED_NURSE) ? 'on' : '']"
            hover-class="fp-chip-hover"
            @tap="toggleNurse(UNASSIGNED_NURSE)"
          >
            <text>未分配</text>
            <text class="fp-num" v-if="unassignedCount > 0">{{ unassignedCount }}</text>
          </view>
        </view>
        <text class="fp-empty" v-else>暂无可筛选的责任护士</text>
      </view>

      <view class="fp-foot">
        <view class="fp-btn ghost" hover-class="fp-btn-hover" @tap="resetFilters">重置</view>
        <view class="fp-btn primary" hover-class="fp-btn-primary-hover" @tap="filterPanelOpen = false">
          查看 {{ filteredPatients.length }} 位患者
        </view>
      </view>
    </view>

    <!-- 3. 摘要行：共 X 位患者 + 右侧红点异常提示 -->
    <view class="result-line" v-if="isDischargedScope">
      <text class="result-main">
        {{ patientFilterScope === 'discharged_today' ? '今出区' : '全出区' }} <text class="result-num">{{ filteredDischargedList.length }}</text> 位患者
      </text>
      <text class="result-sub">{{ patientFilterScope === 'discharged_today' ? '今日24点前' : '近一个月内' }}</text>
    </view>
    <view class="result-line" v-else-if="loadState === 'ready' && patientList.length > 0">
      <view class="result-left">
        <text class="result-main" v-if="hasAnyFilter">
          筛选后 <text class="result-num">{{ filteredPatients.length }}</text> 位患者
        </text>
        <text class="result-main" v-else>共 <text class="result-num">{{ filteredPatients.length }}</text> 位患者</text>
        <text class="result-sub" v-if="hasAnyFilter"> / 全部 {{ patientList.length }} 位</text>
      </view>
      <view class="result-abnormal" v-if="filteredAbnormalCount > 0" @tap="switchScope('abnormal')">
        <text class="result-dot">●</text>
        <text>其中 {{ filteredAbnormalCount }} 位异常</text>
      </view>
    </view>

    <view id="list-anchor"></view>

    <!-- 出区 / 出院列表视图（今出区 / 全出区） -->
    <view class="patient-list" v-if="isDischargedScope">
      <view v-if="dischargedLoading" class="empty-tip">正在加载出区记录...</view>
      <template v-else-if="filteredDischargedList.length > 0">
        <view
          class="patient-card discharged-card"
          v-for="item in filteredDischargedList"
          :key="item.id"
          @tap="goToDischargedDetail(item)"
        >
          <view class="card-top">
            <view class="card-top-left">
              <view class="bed-badge discharged-bed">{{ item.bedNo || '-' }}</view>
              <view class="patient-identity">
                <text class="patient-name">{{ item.patientName }}</text>
                <text class="hospital-no">住院号 {{ item.hospitalNo || '-' }}</text>
              </view>
            </view>
            <view class="status-tags">
              <view :class="['tag', item.dischargeType === 'TRANSFERRED_OUT' ? 'transferred-out' : 'discharged-tag']">
                <text>{{ item.statusText }}</text>
              </view>
            </view>
          </view>
          <view class="nurse-line">
            <text class="nurse-label">原责任护士：</text>
            <text class="nurse-val">{{ item.dutyNurseName || '未分配' }}</text>
            <text class="discharged-time-txt">出区时间：{{ formatDischargeTime(item.dischargeTime) }}</text>
          </view>
          <view class="diag-line" v-if="item.diagnosis">诊断：{{ item.diagnosis }}</view>
          <view class="discharged-lock-tip">
            <AppIcon name="shield-alert" :size="24" color="#999999" />
            <text>{{ item.dischargeType === 'TRANSFERRED_OUT' ? '已转出本科室，禁止后续任何操作' : '已办理出院归档（只读记录）' }}</text>
          </view>
        </view>
      </template>
      <view class="empty-box" v-else>
        <text class="empty-alert-title">{{ patientFilterScope === 'discharged_today' ? '今日24点前暂无出区病患' : '近一个月内暂无出区病患' }}</text>
      </view>
    </view>

    <!-- 病人列表：加载 / 失败 / 空 三态区分，避免把断网显示成「没有病人」 -->
    <StateView
      v-else-if="loadState === 'loading'"
      state="loading"
      :skeleton-rows="4"
    />
    <StateView
      v-else-if="loadState === 'error'"
      state="error"
      title="病区数据加载失败"
      desc="网络不稳定或服务暂时不可用，点击下方按钮重试"
      @retry="reloadCurrentWard"
    />

    <view class="patient-list" v-else>
      <view 
        class="patient-card" 
        v-for="p in pagedPatients" 
        :key="p.id"
        @tap="goToDetail(p.id)"
      >
        <view class="card-top">
          <view class="card-top-left">
            <view class="bed-badge">{{ p.bedNo }}</view>
            <view class="patient-identity">
              <text class="patient-name">{{ p.patientName }}</text>
              <text class="hospital-no">住院号 {{ p.hospitalNo || '-' }}</text>
            </view>
          </view>
          <view class="status-tags">
            <view class="tag duty" v-if="p.isMyDuty">
              <text class="tag-dot"></text>
              <text>在管责任</text>
            </view>
            <view class="tag readonly" v-else-if="!userStore.isHeadNurse">
              <text class="tag-dot"></text>
              <text>仅查阅</text>
            </view>
            <view class="tag alert" v-if="p.isAbnormal">
              <text class="tag-dot"></text>
              <text>异常报警</text>
            </view>
            <view class="tag non-io" v-if="p.needIoRecord === 0">
              <text class="tag-dot"></text>
              <text>非出入量监测</text>
            </view>
            <view class="tag bound" v-if="p.isBound">
              <text class="tag-dot"></text>
              <text>已绑微信</text>
            </view>
            <view class="tag transfer-in" v-if="p.admissionType === 'TRANSFER_IN'">
              <text>他科转入</text>
            </view>
            <view class="tag emergency" v-else-if="p.admissionType === 'EMERGENCY'">
              <text>急诊</text>
            </view>
          </view>
        </view>

        <view class="source-ward-line" v-if="p.admissionType === 'TRANSFER_IN' && p.sourceWardName">
          <text class="sw-label">来源科室：</text>
          <text class="sw-val">{{ p.sourceWardName }}（他科转入）</text>
        </view>

        <view class="nurse-line">
          <text class="nurse-label">责任护士：</text>
          <view class="nurse-val-wrap" v-if="p.assignedNurseName">
            <AppIcon name="user" :size="26" color="#2B6DE5" />
            <text class="nurse-val">{{ p.assignedNurseName }}</text>
          </view>
          <view class="nurse-val-wrap" v-else>
            <AppIcon name="alert-triangle" :size="26" color="#FAAD14" />
            <text class="nurse-none">暂未分配责任护士</text>
          </view>
          <!-- 护士长拥有分配护士按钮 -->
          <button 
            v-if="userStore.isHeadNurse" 
            class="assign-btn" 
            size="mini" 
            @tap.stop="openAssignModal(p)"
          >
            分配护士
          </button>
        </view>

        <view class="diag-line">诊断：{{ p.diagnosis || '暂无诊断' }}</view>

        <!-- 一级护理附加状态：只对开了监护/病重/病危的患者显示，普通卡片不增加行高 -->
        <view
          class="care-tags"
          v-if="p.nursingLevel === 'LEVEL_1' && (p.ecgMonitoring === 1 || p.seriouslyIll === 1 || p.criticallyIll === 1)"
        >
          <text class="care-tag critical" v-if="p.criticallyIll === 1">告病危</text>
          <text class="care-tag serious" v-else-if="p.seriouslyIll === 1">告病重</text>
          <text class="care-tag ecg" v-if="p.ecgMonitoring === 1">心电监测</text>
        </view>

        <!-- 顶部黄色箭头临床警示条（清爽紧凑，仅上方给出警示） -->
        <view class="patient-alert-banner" v-if="p.isAbnormal">
          <AppIcon name="alert-triangle" :size="26" color="#FAAD14" class="alert-arrow-svg" />
          <text class="alert-title">临床警示：</text>
          <text class="alert-desc">{{ p.abnormalReason || '指标存在临床异常风险' }}</text>
        </view>

        <!-- 出入量简报条：整洁清爽无框排版，不在格子里加框 -->
        <view class="io-summary-bar">
          <view class="io-col in">
            <text class="io-label">入量：</text>
            <text class="io-val u-num">{{ p.todayIntake || 0 }} ml</text>
          </view>
          <view class="io-col out">
            <text class="io-label">出量：</text>
            <text class="io-val u-num">{{ p.todayOutput || 0 }} ml</text>
          </view>
          <view class="io-col balance">
            <text class="io-label">净平衡：</text>
            <text :class="['io-val', 'u-num', p.isBalanceAlert ? 'alert-red-text' : ((p.todayBalance || 0) >= 0 ? 'pos' : 'neg')]">
              {{ (p.todayBalance || 0) > 0 ? '+' : '' }}{{ p.todayBalance || 0 }} ml
            </text>
          </view>
        </view>

        <!-- 记录活跃度：一眼看出谁可能漏记 -->
        <view :class="['record-pulse', p.isMissed ? 'missed' : '']">
          <text class="pulse-dot" :class="p.isMissed ? 'dot-warn' : 'dot-ok'"></text>
          <text class="pulse-text">{{ recordPulseText(p) }}</text>
        </view>

        <!-- 快捷操作：只留两个高频动作，其余收进「更多」，避免误触出院 -->
        <view class="card-actions" @tap.stop>
          <button 
            :class="['quick-btn', 'in', (p.isMyDuty || userStore.isHeadNurse) ? '' : 'btn-disabled']" 
            size="mini" 
            @tap="handleCardRecord(p, 'intake')"
          >
            <AppIcon name="plus" :size="24" :color="(p.isMyDuty || userStore.isHeadNurse) ? '#07C160' : '#BFBFBF'" />
            <text>记入量</text>
          </button>
          <button 
            :class="['quick-btn', 'out', (p.isMyDuty || userStore.isHeadNurse) ? '' : 'btn-disabled']" 
            size="mini" 
            @tap="handleCardRecord(p, 'output')"
          >
            <AppIcon name="plus" :size="24" :color="(p.isMyDuty || userStore.isHeadNurse) ? '#D48806' : '#BFBFBF'" />
            <text>记出量</text>
          </button>
          <button class="quick-btn more" size="mini" @tap="openMoreActions(p)">
            <text>更多</text>
            <AppIcon name="more" :size="26" color="#666666" />
          </button>
        </view>
      </view>

      <view class="empty-tip" v-if="displayPatientList.length === 0">
        <!-- 有筛选条件时先说「没匹配」而不是「没病人」，否则护士会以为病区空了 -->
        <view class="empty-alert-box" v-if="hasAnyFilter && patientList.length > 0">
          <view class="empty-icon-circle"><AppIcon name="search" :size="48" color="#2B6DE5" /></view>
          <text class="empty-alert-title">当前条件下没有患者</text>
          <text class="empty-alert-desc">{{ activeFilterText }}</text>
          <button class="m-btn small primary back-all-btn" @tap="resetFilters">清除筛选条件</button>
        </view>
        <view class="empty-alert-box" v-else-if="patientFilterScope === 'abnormal'">
          <view class="empty-icon-circle empty-icon-circle--success"><AppIcon name="check-circle" :size="48" color="#07C160" /></view>
          <text class="empty-alert-title">当前病区暂无异常预警病患</text>
          <text class="empty-alert-desc">24小时少尿(＜400ml)、差值过大(＞1000ml)与高容量输液(＞3000ml)指标均处于安全范围</text>
          <button class="m-btn small primary back-all-btn" @tap="patientFilterScope = userStore.isHeadNurse ? 'all' : 'my'">返回查看病患列表</button>
        </view>
        <view class="empty-alert-box" v-else-if="patientFilterScope === 'missed'">
          <view class="empty-icon-circle empty-icon-circle--success"><AppIcon name="check-circle" :size="48" color="#07C160" /></view>
          <text class="empty-alert-title">{{ userStore.isHeadNurse ? '全部患者' : '我管辖的患者' }} 4 小时内均有记录</text>
          <text class="empty-alert-desc">当前没有需要补记的患者</text>
          <button class="m-btn small primary back-all-btn" @tap="patientFilterScope = userStore.isHeadNurse ? 'all' : 'my'">返回查看病患列表</button>
        </view>
        <view v-else-if="userStore.isHeadNurse" class="empty-nurse-box">
          <text class="empty-nurse-text">该病区暂无在院病人</text>
          <button class="m-btn small primary empty-claim-btn" @tap="openAddPatientModal">＋ 建档录入病人</button>
        </view>
        <view v-else class="empty-nurse-box">
          <text class="empty-nurse-text" v-if="patientFilterScope === 'my'">您当前在管床位暂无在院病人，或尚未认领当班床位</text>
          <text class="empty-nurse-text" v-else>该病房暂无在院病人</text>
          <button class="m-btn small primary empty-claim-btn" @tap="openDutyBedModal">选择管辖床位</button>
          <button class="m-btn small outline empty-claim-btn" @tap="openAddPatientModal">＋ 建档录入病人</button>
        </view>
      </view>
    </view>

    <!-- 右侧悬浮分页：只在多页时出现，固定视口居中，翻页不用滚到底；可收起成贴边窄条 -->
    <view
      :class="['page-rail', railCollapsed ? 'rail-collapsed' : '', railAwake ? 'rail-awake' : '']"
      v-if="pagerVisible"
      @touchstart="wakeRail"
    >
      <block v-if="!railCollapsed">
        <view class="rail-fold" hover-class="rail-fold-hover" @tap="collapseRail">
          <text class="rail-fold-icon"></text>
        </view>
        <view
          :class="['rail-btn', currentPage <= 1 ? 'disabled' : '']"
          hover-class="rail-btn-hover"
          @tap="goPrevPage"
        >
          <AppIcon name="chevron-up" :size="24" :color="currentPage <= 1 ? '#CBD5E1' : '#666666'" />
        </view>
        <view class="rail-page">
          <text class="rail-cur">{{ currentPage }}</text>
          <text class="rail-total">/{{ totalPages }} 页</text>
        </view>
        <view
          :class="['rail-btn', currentPage >= totalPages ? 'disabled' : '']"
          hover-class="rail-btn-hover"
          @tap="goNextPage"
        >
          <AppIcon name="chevron-down" :size="24" :color="currentPage >= totalPages ? '#CBD5E1' : '#666666'" />
        </view>
        <view class="rail-divider"></view>
        <view class="rail-size" hover-class="rail-btn-hover" @tap="choosePageSize">
          <text class="rail-size-num">{{ pageSize }}</text>
          <text class="rail-size-txt">条/页</text>
        </view>
      </block>

      <!-- 收起态：贴右侧窄条，仍显示页码，点一下展开 -->
      <view class="rail-tab" v-else hover-class="rail-tab-hover" @tap="expandRail">
        <text class="rail-tab-icon"></text>
        <text class="rail-tab-cur">{{ currentPage }}</text>
        <text class="rail-tab-total">/{{ totalPages }}</text>
      </view>
    </view>

    <!-- 回到顶部：滚过半屏后出现，落在 tabbar 上方，不与分页轨道打架 -->
    <view class="back-top" v-if="showBackTop" hover-class="back-top-hover" @tap="scrollToTop">
      <text class="back-top-arrow"></text>
      <text class="back-top-txt">顶部</text>
    </view>

    <!-- 护士长弹窗：分配责任护士 -->
    <view class="modal-mask" v-if="showAssignModal">
      <view class="modal-content">
        <view class="modal-title">为【{{ currentAssignPatient?.bedNo }} - {{ currentAssignPatient?.patientName }}】分配责任护士</view>
        <view class="form-desc">请选择负责该床位出入量监测的责任护士：</view>
        <view class="nurse-picker-list">
          <view 
            :class="['n-item', selectedNurseId === n.id ? 'active' : '']"
            v-for="n in nurseList" 
            :key="n.id"
            @tap="selectedNurseId = n.id"
          >
            <text class="n-name">{{ n.realName }} (工号: {{ n.jobNumber }})</text>
            <text class="n-role">{{ n.role === 'HEAD_NURSE' ? '护士长' : '护士' }}</text>
          </view>
        </view>
        <view class="modal-actions">
          <button class="m-btn cancel" @tap="showAssignModal = false">取消</button>
          <button class="m-btn confirm" type="primary" @tap="confirmAssignNurse">确认分配</button>
        </view>
      </view>
    </view>

    <!-- 护士长弹窗：新建病房 -->
    <view class="modal-mask" v-if="showAddWardModal">
      <view class="modal-content">
        <view class="modal-title">新建病房/病区</view>
        <view class="form-item">
          <text class="form-label">病区名称 *</text>
          <input class="form-input" v-model="formWard.wardName" placeholder="如：心内科三病区" />
        </view>
        <view class="form-item">
          <text class="form-label">所属科室 *</text>
          <input class="form-input" v-model="formWard.department" placeholder="如：心血管内科" />
        </view>
        <view class="form-item">
          <text class="form-label">房号</text>
          <input class="form-input" v-model="formWard.roomNo" placeholder="如：301室" />
        </view>
        <view class="modal-actions">
          <button class="m-btn cancel" @tap="showAddWardModal = false">取消</button>
          <button class="m-btn confirm" type="primary" @tap="handleAddWard">创建病房</button>
        </view>
      </view>
    </view>

    <!-- 护士长弹窗：新建床位 -->
    <view class="modal-mask" v-if="showAddBedModal">
      <view class="modal-content">
        <view class="modal-title">在【{{ currentWard?.wardName }}】新建床位</view>
        <view class="form-item">
          <text class="form-label">床位号 *</text>
          <input class="form-input" v-model="formBed.bedNo" placeholder="如：03床、加01床" />
        </view>
        <view class="modal-actions">
          <button class="m-btn cancel" @tap="showAddBedModal = false">取消</button>
          <button class="m-btn confirm" type="primary" @tap="handleAddBed">添加床位</button>
        </view>
      </view>
    </view>

    <!-- 公共建档弹窗组件（T1-09 与个人中心复用） -->
    <PatientCreateModal
      v-model:visible="showAddPatientModal"
      :default-ward-id="currentWard?.id"
      :wards="wardList"
      @saved="onPatientModalSaved"
    />

    <!-- 离线待同步队列详情弹窗（T1-02：绝不静默丢数据，支持查看失败原因与人工重试/放弃） -->
    <view class="modal-mask" v-if="showOfflineModal" @tap="showOfflineModal = false">
      <view class="correction-modal" @tap.stop>
        <view class="cm-head">
          <text class="cm-title">离线待同步记录 ({{ offlineQueueList.length }})</text>
          <view class="cm-close" @tap="showOfflineModal = false">
            <AppIcon name="close" :size="32" color="#999999" />
          </view>
        </view>
        <view class="cm-tip">弱网或登录过期时记录会暂存在本机，带幂等保护不会重复入库。</view>
        <scroll-view scroll-y class="cm-body">
          <view class="cm-item" v-for="q in offlineQueueList" :key="q.id">
            <view class="cm-line1">
              <text class="cm-bed">{{ q.type === 'intake' ? '入量' : '出量' }}</text>
              <text class="cm-name">{{ q.label || '离线记录' }}</text>
              <text :class="['cm-time', q.status === 'failed' ? 'text-danger' : '']">
                {{ q.status === 'failed' ? '同步失败' : '待补传' }}
              </text>
            </view>
            <view class="cm-reason strong" v-if="q.errorMsg">原因：{{ q.errorMsg }}</view>
            <view class="cm-actions">
              <text class="cm-btn ghost" @tap="discardOfflineItem(q.id)">人工放弃</text>
            </view>
          </view>
          <view class="cm-empty" v-if="offlineQueueList.length === 0">队列已清空</view>
        </scroll-view>
        <view class="modal-actions" style="padding: 16rpx 24rpx 24rpx;">
          <button class="m-btn cancel" @tap="showOfflineModal = false">关闭</button>
          <button class="m-btn confirm" type="primary" @tap="retryOffline">全部重试同步</button>
        </view>
      </view>
    </view>

    <!-- 待核对记录弹窗 -->
    <view class="modal-mask" v-if="showCorrectionModal" @tap="showCorrectionModal = false">
      <view class="correction-modal" @tap.stop>
        <view class="cm-head">
          <text class="cm-title">待处理 ({{ correctionList.length }})</text>
          <view class="cm-close" @tap="showCorrectionModal = false">
            <AppIcon name="close" :size="32" color="#999999" />
          </view>
        </view>
        <view class="cm-tip">症状上报请到床边看；记录说记错的，点「确认无误」或「驳回」——驳回会从今天的出入量里移除，患者重新记。</view>
        <scroll-view scroll-y class="cm-body">
          <view
            class="cm-item"
            :class="{ 'cm-sym': c.category === 'SYMPTOM' }"
            v-for="c in correctionList"
            :key="c.id"
            @tap="onCorrectionTap(c)"
          >
            <view class="cm-line1">
              <text class="cm-bed">{{ c.bedNo }}</text>
              <text class="cm-name">{{ c.patientName }}</text>
              <text class="cm-sym-tag" v-if="c.category === 'SYMPTOM'">症状上报</text>
              <text class="cm-time">{{ (c.recordTime || '').substring(11, 16) }}</text>
            </view>

            <!-- 症状：没有对错可判断，给一个「知道了」就收口 -->
            <template v-if="c.category === 'SYMPTOM'">
              <view class="cm-line2">{{ c.itemName }}<text v-if="c.amount"> · {{ c.amount }}ml</text></view>
              <view class="cm-reason strong">患者自己上报的，请到床边看一下</view>
              <view class="cm-actions" @tap.stop>
                <text class="cm-btn primary" @tap.stop="dismissCorrection(c)">知道了</text>
              </view>
            </template>

            <!-- 记错了：护士只判断，不代改 -->
            <template v-else>
              <view class="cm-line2">
                {{ c.category === 'INTAKE' ? '喝的' : '排的' }} {{ c.amount }}ml · {{ c.itemName }}
              </view>
              <view class="cm-reason">患者说：{{ c.reason || '没说明原因' }}</view>
              <view class="cm-look">看这条的上下文 ›</view>
              <view class="cm-actions" @tap.stop>
                <text class="cm-btn ghost" @tap.stop="rejectCorrection(c)">驳回，让患者重记</text>
                <text class="cm-btn primary" @tap.stop="dismissCorrection(c)">确认无误</text>
              </view>
            </template>
          </view>
          <view class="cm-empty" v-if="correctionList.length === 0">暂无待处理</view>
        </scroll-view>
      </view>
    </view>

    <!-- 切换病房弹窗（支持查看全部科室/病区） -->
    <view class="modal-mask" v-if="showWardModal" @tap="showWardModal = false">
      <view class="ward-modal-box" @tap.stop>
        <view class="ward-modal-header">
          <view class="ward-modal-title-row">
            <AppIcon name="hospital" :size="34" color="#2B6DE5" />
            <text class="ward-modal-title">切换病房/病区</text>
          </view>
          <view class="ward-modal-close" @tap="showWardModal = false">
            <AppIcon name="close" :size="32" color="#999999" />
          </view>
        </view>
        <scroll-view scroll-y class="ward-modal-scroll">
          <view 
            v-for="w in wardList" 
            :key="w.id"
            :class="['ward-select-item', currentWard?.id === w.id ? 'active' : '']"
            @tap="selectWard(w)"
          >
            <view class="w-item-left">
              <text class="w-name">{{ w.wardName }}</text>
              <text class="w-dept" v-if="w.department">({{ w.department }})</text>
            </view>
            <AppIcon v-if="currentWard?.id === w.id" name="check" :size="30" color="#2B6DE5" />
          </view>
        </scroll-view>
      </view>
    </view>

    <!-- 护士当班自主认领/换班管辖床位弹窗（统一系统清爽蓝色圆角样式） -->
    <view class="pad-modal-mask" v-if="showDutyBedModal" @tap="showDutyBedModal = false">
      <view class="pad-modal-window" @tap.stop>
        <!-- 头部：标题 + 已选计数 + 关闭按钮 -->
        <view class="pad-modal-header">
          <view class="pad-header-left">
            <text class="pad-modal-title">选择管辖床位</text>
            <text class="pad-selected-pill">已选 {{ selectedDutyBedIds.length }} 床</text>
          </view>
          <view class="pad-close-btn" @tap="showDutyBedModal = false">
            <AppIcon name="close" :size="34" color="#FFFFFF" />
          </view>
        </view>

        <!-- 提示说明条 -->
        <view class="pad-notice-bar">
          <AppIcon name="rich-lightbulb" :size="32" class="pad-notice-icon" />
          <text class="pad-notice-text">勾选床位接班即可开始记录出入量，最后交班打勾者为该床位责任护士。</text>
        </view>

        <!-- 搜索栏：支持按床号 / 姓名 / 在管护士快速查找 -->
        <view class="pad-search-bar">
          <view class="pad-search-box">
            <AppIcon name="search" :size="28" color="#999999" class="pad-search-icon-svg" />
            <input
              class="pad-search-input"
              v-model="dutyBedKeyword"
              placeholder="搜索床号 / 患者姓名 / 在管护士"
              placeholder-class="pad-search-ph"
              @input="onDutyBedSearchInput"
            />
            <view class="pad-search-clear" v-if="dutyBedKeyword" @tap="clearDutyBedSearch">
              <AppIcon name="close" :size="20" color="#FFFFFF" />
            </view>
          </view>
          <text class="pad-search-count u-num">共 {{ filteredDutyBedList.length }} 床</text>
        </view>

        <!-- 床位列表（分页展示） -->
        <scroll-view scroll-y class="pad-bed-scroll">
          <view class="pad-bed-list-inner">
            <view 
              v-for="b in pagedDutyBedList" 
              :key="b.bedId"
              :class="['pad-bed-item', selectedDutyBedIds.includes(b.bedId) ? 'pad-item-checked' : '']"
              @tap="toggleDutyBed(b.bedId)"
            >
              <view class="pad-bed-badge u-num">{{ b.bedNo }}</view>
              <view class="pad-bed-content">
                <view class="pad-bed-line1">
                  <text :class="['pad-patient-chip', !b.patientId ? 'chip-empty' : '']">
                    {{ b.patientName || '（空床）' }}
                  </text>
                </view>
                <view class="pad-bed-line2" v-if="b.currentNurseName">
                  <text class="pad-other-nurse">当前在管：{{ b.currentNurseName }}</text>
                </view>
              </view>
              <view class="pad-checkbox-col">
                <view :class="['pad-checkbox-square', selectedDutyBedIds.includes(b.bedId) ? 'checked' : '']">
                  <AppIcon v-if="selectedDutyBedIds.includes(b.bedId)" name="check" :size="24" color="#FFFFFF" />
                </view>
              </view>
            </view>

            <view class="pad-empty-box" v-if="filteredDutyBedList.length === 0">
              <text>{{ dutyBedKeyword ? '未找到匹配的床位或患者' : '当前病区暂无床位' }}</text>
            </view>
          </view>
        </scroll-view>

        <!-- 分页栏 -->
        <view class="pad-pager-bar" v-if="filteredDutyBedList.length > 0">
          <view class="pad-size-picker" hover-class="pad-size-hover" @tap="chooseDutyBedPageSize">
            <text class="pad-size-num u-num">{{ dutyBedPageSize }}</text>
            <text class="pad-size-unit">条/页</text>
            <AppIcon name="chevron-down" :size="20" color="#666666" />
          </view>
          <text class="pad-pager-info u-num">第 <text class="pad-pager-cur">{{ dutyBedPage }}</text>/{{ dutyBedTotalPages }} 页</text>
          <view class="pad-pager-actions">
            <view
              :class="['pad-pager-btn', dutyBedPage <= 1 ? 'disabled' : '']"
              @tap="goDutyBedPage(dutyBedPage - 1)"
            >上一页</view>
            <view
              :class="['pad-pager-btn', dutyBedPage >= dutyBedTotalPages ? 'disabled' : '']"
              @tap="goDutyBedPage(dutyBedPage + 1)"
            >下一页</view>
          </view>
        </view>

        <!-- 底部控制栏 -->
        <view class="pad-modal-footer">
          <view class="pad-select-all-box" @tap="toggleSelectAllDutyBeds">
            <view :class="['pad-checkbox-square', 'pad-small-check', isAllDutyBedsSelected ? 'checked' : '']">
              <AppIcon v-if="isAllDutyBedsSelected" name="check" :size="20" color="#FFFFFF" />
            </view>
            <text class="pad-select-all-text">全选</text>
          </view>
          <view class="pad-footer-actions">
            <button class="pad-btn pad-exit-btn" @tap="showDutyBedModal = false">取消</button>
            <button class="pad-btn pad-confirm-btn" :loading="isDutyBedSaving" @tap="handleSaveDutyBeds">确认保存</button>
          </view>
        </view>
      </view>
    </view>
    </template>

    <!-- 统一患者卡片「更多」操作菜单 -->
    <AppActionSheet
      v-model:visible="showMoreActionSheet"
      :title="moreActionPatient ? `${moreActionPatient.bedNo} · ${moreActionPatient.patientName}` : ''"
      :subtitle="moreActionPatient?.hospitalNo ? `住院号 ${moreActionPatient.hospitalNo}` : ''"
      :actions="moreActionList"
      @select="onSelectMoreAction"
    />

    <!-- 转科申请 / 调床弹窗 -->
    <BedTransferModal
      :visible="showTransferModal"
      :patient="transferTargetPatient"
      @close="showTransferModal = false"
      @success="onBedTransferSuccess"
    />

    <!-- 目标责任护士确认转科弹窗 -->
    <BedTransferConfirmModal
      :visible="showConfirmTransferModal"
      :transfer-item="confirmTransferItem"
      @close="showConfirmTransferModal = false"
      @success="onConfirmTransferSuccess"
    />

    <!-- 底部角色定制导航栏 -->
    <CustomTabBar current="index" />
  </view>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { onPullDownRefresh, onShow, onHide, onUnload, onPageScroll } from '@dcloudio/uni-app'
import { useUserStore } from '../../stores/user'
import { getWardsApi, getWardOverviewApi, createWardApi } from '../../api/ward'
import { getBedsByWardApi, createBedApi, getPendingConfirmTransfersApi } from '../../api/bed'
import { getPatientsApi, createPatientApi, assignNurseApi, dischargePatientApi, getDischargedPatientsApi } from '../../api/patient'
import { getActiveNursesApi } from '../../api/auth'
import { getMyAssignmentsApi, claimMyDutyBedsApi } from '../../api/nurse'
import { getCorrectionRequestsApi, handleCorrectionRequestApi, rejectCorrectionRequestApi } from '../../api/record'
import { getShiftHandoverPendingApi } from '../../api/handover'
import { formatDate, formatSinceLastRecord } from '../../utils/date'
import { compareBedNo } from '../../utils/bedSort'
import { syncRoleTabBar } from '../../utils/tabbar'
import { queueCount, failedQueueCount, getQueue, discardQueueItem, retryAllFailed, flushQueue } from '../../utils/offline'
import CustomTabBar from '../../components/CustomTabBar.vue'
import StateView from '../../components/StateView.vue'
import SubscribeBanner from '../../components/SubscribeBanner.vue'
import PatientCreateModal from '../../components/PatientCreateModal.vue'
import BedTransferModal from '../../components/BedTransferModal.vue'
import BedTransferConfirmModal from '../../components/BedTransferConfirmModal.vue'
import AppIcon from '../../components/common/AppIcon.vue'
import AppActionSheet from '../../components/common/AppActionSheet.vue'

const userStore = useUserStore()
const wardList = ref([])
// 交班工作台提交后，护士要在小程序端签名接班；首页给一个带角标的入口
const pendingHandoverCount = ref(0)
const currentWard = ref(null)
const overview = ref(null)
const patientList = ref([])
const patientFilterScope = ref('my') // 护士默认聚焦在“我管辖的”
const loadState = ref('loading') // loading | error | ready
const offlinePending = ref(queueCount())
const offlineFailed = ref(failedQueueCount())
const showOfflineModal = ref(false)
const offlineQueueList = ref([])

function syncOfflineMeta() {
  offlineQueueList.value = getQueue()
  offlinePending.value = queueCount()
  offlineFailed.value = failedQueueCount()
}

function openOfflineModal() {
  syncOfflineMeta()
  showOfflineModal.value = true
}

function discardOfflineItem(id) {
  uni.showModal({
    title: '确认放弃该条离线记录？',
    content: '放弃后将从本机移除，不会再尝试同步。',
    confirmColor: '#ff4d4f',
    success: (res) => {
      if (!res.confirm) return
      discardQueueItem(id)
      syncOfflineMeta()
      if (offlinePending.value === 0) {
        showOfflineModal.value = false
      }
    }
  })
}

// 患者反馈「记错了」的待核对列表
const correctionList = ref([])
const showCorrectionModal = ref(false)

// 症状上报不是数据问题，是病情问题，必须在列表最上面
const symptomCount = computed(() => correctionList.value.filter(c => c.category === 'SYMPTOM').length)
const correctionBannerText = computed(() => {
  const symptom = symptomCount.value
  const wrong = correctionList.value.length - symptom
  if (symptom > 0 && wrong > 0) return `${symptom} 条症状上报，${wrong} 条说记错了`
  if (symptom > 0) return `${symptom} 条症状上报，请当面看一下`
  return `${wrong} 条记录患者说记错了`
})

async function loadCorrections(wardId) {
  if (!wardId) return
  try {
    const list = await getCorrectionRequestsApi(wardId)
    // 症状排前面：护士扫一眼先看到病情信号
    correctionList.value = (list || []).slice().sort((a, b) => {
      const sa = a.category === 'SYMPTOM' ? 0 : 1
      const sb = b.category === 'SYMPTOM' ? 0 : 1
      return sa - sb
    })
  } catch (e) {
    // 拉不到不影响主流程，下一次刷新再试
    correctionList.value = []
  }
}

// 症状上报没有「对错」可判断，点一下就是知道了
function onCorrectionTap(item) {
  if (item.category === 'SYMPTOM') {
    uni.showModal({
      title: `${item.bedNo} ${item.patientName}`,
      content: `${item.itemName}${item.amount ? ' · ' + item.amount + 'ml' : ''}\n上报时间 ${(item.createTime || '').replace('T', ' ').substring(0, 16)}\n\n患者自己上报的症状，请到床边看一下。`,
      confirmText: '知道了',
      showCancel: false
    })
    return
  }
  goFixCorrection(item)
}

// 记录本身没问题 / 症状已知晓
async function dismissCorrection(item) {
  try {
    await handleCorrectionRequestApi(item.id)
    correctionList.value = correctionList.value.filter(c => c.id !== item.id)
    uni.showToast({
      title: item.category === 'SYMPTOM' ? '已知晓，请到床边查看' : '已标记确认无误',
      icon: 'none'
    })
  } catch (e) {
    console.error('处理核对请求失败', e)
  }
}

// 记录不成立：不代改，直接撤掉这条，让患者重新记一次
async function rejectCorrection(item) {
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: '驳回这条记录？',
      content: `【${item.itemName} ${item.amount}ml】会从今天的出入量里移除，患者会收到提醒重新记一次。\n\n护士不代改数据，驳回后不可撤回。`,
      confirmText: '驳回',
      confirmColor: '#ff4d4f',
      success: (res) => resolve(res.confirm),
      fail: () => resolve(false)
    })
  })
  if (!confirmed) return
  try {
    await rejectCorrectionRequestApi(item.id)
    correctionList.value = correctionList.value.filter(c => c.id !== item.id)
    uni.showToast({ title: '已驳回，等患者重记', icon: 'none' })
    if (currentWard.value) {
      loadWardData(currentWard.value.id)
    }
  } catch (e) {
    console.error('驳回失败', e)
    uni.showToast({ title: '驳回失败，请重试', icon: 'none' })
  }
}

// 点进患者详情，只是想看看这条记录的上下文（谁录的、旁边还记了什么），
// 判断对错仍然只在详情页点「确认无误 / 驳回」，不允许护士代改患者的记录
async function goFixCorrection(item) {
  showCorrectionModal.value = false
  const datePart = (item.recordTime || '').substring(0, 10)
  const query = [
    `patientId=${item.patientId}`,
    `recordId=${item.recordId}`,
    `category=${item.category}`,
    `correctionId=${item.id}`,
    datePart ? `date=${datePart}` : '',
    `reason=${encodeURIComponent(item.reason || '')}`
  ].filter(Boolean).join('&')
  uni.navigateTo({ url: `/pages/patient/detail?${query}` })
}

async function retryOffline() {
  uni.showLoading({ title: '正在补传…' })
  await retryAllFailed()
  uni.hideLoading()
  syncOfflineMeta()
  if (offlinePending.value === 0) {
    showOfflineModal.value = false
  }
  await reloadCurrentWard()
}

const allPatientsCount = computed(() => patientList.value.length)

// 我管辖的床号列表
const myDutyBedNos = computed(() => {
  return patientList.value.filter(p => p.isMyDuty).map(p => p.bedNo)
})

// 我管辖的在院患者（顶部数字、漏记哨兵、合计入出量共用这一个基数）
const myDutyPatients = computed(() => patientList.value.filter(p => p.isMyDuty))

const myPatientsCount = computed(() => myDutyPatients.value.length)

// 护士：'我负责' 与 '全部' 是两个视角，护士长只有病区视角
const isWardScope = computed(() => userStore.isHeadNurse || patientFilterScope.value === 'all')

const headerPatientCount = computed(() => (isWardScope.value ? allPatientsCount.value : myPatientsCount.value))

const headerPatientLabel = computed(() => {
  if (userStore.isHeadNurse) return '病区总病患'
  if (isWardScope.value) return '全部病患'
  return '我负责病患'
})

// 头部合计：看全部时用病区汇总，看我负责时只算我管的床
const headerIntake = computed(() => {
  if (isWardScope.value) return overview.value?.wardTotalIntake || 0
  return myDutyPatients.value.reduce((sum, p) => sum + Number(p.todayIntake || 0), 0)
})

const headerOutput = computed(() => {
  if (isWardScope.value) return overview.value?.wardTotalOutput || 0
  return myDutyPatients.value.reduce((sum, p) => sum + Number(p.todayOutput || 0), 0)
})

const abnormalPatientsCount = computed(() => {
  return patientList.value.filter(p => p.isAbnormal).length
})

// 漏记哨兵：护士只看自己管辖的床（超出自己管辖的床提醒了也补不了），护士长看全病区
const missedPatients = computed(() => {
  const base = userStore.isHeadNurse ? patientList.value : myDutyPatients.value
  return base.filter(p => p.isMissed)
})

const missedPatientsCount = computed(() => missedPatients.value.length)

const missedBannerText = computed(() => {
  const prefix = userStore.isHeadNurse ? '' : '我管辖的 '
  return `${prefix}${missedPatientsCount.value} 位患者超过 4 小时未记录`
})

function toggleHeaderScope() {
  if (userStore.isHeadNurse) {
    patientFilterScope.value = 'all'
    return
  }
  patientFilterScope.value = patientFilterScope.value === 'my' ? 'all' : 'my'
}

// ===== 病患检索 / 筛选 / 分页 =====
// 出入量的「范围」只看今日累计，口径与卡片上的数字完全一致，避免筛选结果和看到的数值对不上
const ioRangeOptions = [
  { value: 'ALL', label: '不限' },
  { value: 'NONE_RECORD', label: '无记录' },
  { value: 'OUT_LOW', label: '出量 <400' },
  { value: 'OUT_NORMAL', label: '出量 400–2500' },
  { value: 'OUT_HIGH', label: '出量 >2500' },
  { value: 'BALANCE_HIGH', label: '失衡 >1000' }
]
const nursingFilterOptions = [
  { value: 'ALL', label: '不限' },
  { value: 'SPECIAL', label: '特级' },
  { value: 'LEVEL_1', label: '一级' },
  { value: 'LEVEL_2', label: '二级' },
  { value: 'LEVEL_3', label: '三级' }
]
// 附加状态在数据层只对一级护理生效，且病重/病危互斥，所以这里是单选而不是多选
const careFlagOptions = [
  { value: 'ALL', label: '不限', tone: '' },
  { value: 'ECG', label: '心电监测', tone: '' },
  { value: 'SERIOUS', label: '告病重', tone: 'warn' },
  { value: 'CRITICAL', label: '告病危', tone: 'danger' }
]
const UNASSIGNED_NURSE = '__UNASSIGNED__'
const PAGE_SIZE_KEY = 'patient_page_size'
const PAGE_SIZE_CHOICES = [5, 10, 15, 20]

const keyword = ref('')
const filterPanelOpen = ref(false)
const filters = reactive({
  ioRange: 'ALL',
  nursingLevel: 'ALL',
  careFlag: 'ALL',
  nurseNames: []
})

const storedPageSize = Number(uni.getStorageSync(PAGE_SIZE_KEY))
const pageSize = ref(PAGE_SIZE_CHOICES.includes(storedPageSize) ? storedPageSize : 5)
const currentPage = ref(1)

// 分页轨道收起态 / 回到顶部：只跟滚动位置有关，不写存储（换人换班不继承）
const railCollapsed = ref(false)
// 幽灵态/唤醒态：平时面板全透明只留数字，指针悬停或手指按下才现出白底卡片
// 小程序没有 hover，靠 touchstart 唤醒 + 2.6s 后自行熄灭；H5 另用 :hover 兜底
const railAwake = ref(false)
let railAwakeTimer = null

function wakeRail() {
  railAwake.value = true
  if (railAwakeTimer) clearTimeout(railAwakeTimer)
  railAwakeTimer = setTimeout(() => {
    railAwake.value = false
    railAwakeTimer = null
  }, 2600)
}

// 回到顶部用 420/360 两个阈值做滞回，避免正好停在临界点时长按抖动、按钮闪
const showBackTop = ref(false)
let lastScrollTop = 0
// 手动展开后给 3 秒保护，避免刚点开又被下滑自动收起
let railHoldUntil = 0

// 当前页签对应的基数（我管辖 / 全部 / 异常），筛选只在这个基数上继续收窄
const scopePatients = computed(() => {
  if (patientFilterScope.value === 'abnormal') {
    return patientList.value.filter(p => p.isAbnormal)
  }
  if (patientFilterScope.value === 'missed') {
    return missedPatients.value
  }
  if (userStore.isHeadNurse || patientFilterScope.value === 'all') {
    return patientList.value
  }
  return myDutyPatients.value
})

// 一个患者可能同时有多名责任护士（后端返回 assignedNurseNames）
function nurseNamesOf(p) {
  if (Array.isArray(p.assignedNurseNames) && p.assignedNurseNames.length > 0) {
    return p.assignedNurseNames
  }
  return p.assignedNurseName ? [p.assignedNurseName] : []
}

// 纯数字关键词优先当床号看：护士搜「10」是想找 10 床，不该被住院号里的 10 带出来
const keywordBedHits = computed(() => {
  const kw = keyword.value.trim()
  if (!/^\d+$/.test(kw)) return null
  const hits = scopePatients.value.filter(p => String(p.bedNo || '').replace(/[^\d]/g, '') === kw)
  return hits.length > 0 ? new Set(hits.map(p => p.id)) : null
})

function matchKeyword(p) {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return true
  if (keywordBedHits.value) return keywordBedHits.value.has(p.id)
  const hay = [p.patientName, p.bedNo, p.hospitalNo]
    .filter(Boolean)
    .map(v => String(v).toLowerCase())
  return hay.some(v => v.includes(kw))
}

function matchIoRange(p) {
  const range = filters.ioRange
  if (range === 'ALL') return true
  const intake = Number(p.todayIntake || 0)
  const output = Number(p.todayOutput || 0)
  if (range === 'NONE_RECORD') return Number(p.todayRecordCount || 0) === 0
  if (range === 'OUT_LOW') return output < 400
  if (range === 'OUT_NORMAL') return output >= 400 && output <= 2500
  if (range === 'OUT_HIGH') return output > 2500
  // 失衡按绝对值算：正负偏差 >1000ml 都属于需要关注的液体失衡（与卡片上的净平衡同一个数）
  if (range === 'BALANCE_HIGH') return Math.abs(Number(p.todayBalance ?? (intake - output))) > 1000
  return true
}

function matchNursing(p) {
  if (filters.nursingLevel !== 'ALL' && p.nursingLevel !== filters.nursingLevel) return false
  // 附加状态只由一级护理下钻产生，但这里按「独立条件」处理，避免上下文丢失时静默放行
  if (filters.careFlag === 'ALL') return true
  if (filters.careFlag === 'ECG') return p.ecgMonitoring === 1
  if (filters.careFlag === 'SERIOUS') return p.seriouslyIll === 1
  if (filters.careFlag === 'CRITICAL') return p.criticallyIll === 1
  return true
}

function matchNurse(p) {
  const selected = filters.nurseNames
  if (selected.length === 0) return true
  const names = nurseNamesOf(p)
  if (names.length === 0) return selected.includes(UNASSIGNED_NURSE)
  return names.some(n => selected.includes(n))
}

const filteredPatients = computed(() => {
  return scopePatients.value
    .filter(p => matchKeyword(p) && matchIoRange(p) && matchNursing(p) && matchNurse(p))
    .slice()
    .sort((a, b) => compareBedNo(a.bedNo, b.bedNo))
})

const filteredAbnormalCount = computed(() => {
  return filteredPatients.value.filter(p => p.isAbnormal).length
})

// 兼容原有「床旁连录队列」等逻辑：displayPatientList 仍是筛选后的完整名单，不含分页
const displayPatientList = computed(() => filteredPatients.value)

const totalPages = computed(() => Math.max(1, Math.ceil(filteredPatients.value.length / pageSize.value)))
const showPager = computed(() => filteredPatients.value.length > 0)
// 面板展开时先把轨道收起来，否则会压住面板右侧的条件芯片
const pagerVisible = computed(() => showPager.value && !filterPanelOpen.value)
const pagedPatients = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return filteredPatients.value.slice(start, start + pageSize.value)
})

// 护士筛选项直接从「当前页签名单」里归纳：数字和选完的结果一致，没有患者的护士不出现
const wardNurseChips = computed(() => {
  const counter = {}
  scopePatients.value.forEach(p => {
    nurseNamesOf(p).forEach(n => {
      counter[n] = (counter[n] || 0) + 1
    })
  })
  return Object.keys(counter)
    .map(name => ({ name, count: counter[name] }))
    .sort((a, b) => b.count - a.count)
})

const unassignedCount = computed(() => {
  return scopePatients.value.filter(p => nurseNamesOf(p).length === 0).length
})

const noRecordCount = computed(() => {
  return scopePatients.value.filter(p => Number(p.todayRecordCount || 0) === 0).length
})

const activeFilterCount = computed(() => {
  let n = 0
  if (filters.ioRange !== 'ALL') n += 1
  if (filters.nursingLevel !== 'ALL') n += 1
  if (filters.careFlag !== 'ALL') n += 1
  n += filters.nurseNames.length
  return n
})

const hasAnyFilter = computed(() => activeFilterCount.value > 0 || keyword.value.trim() !== '')

function labelOf(options, value) {
  const hit = options.find(o => o.value === value)
  return hit ? hit.label : ''
}

const activeFilterChips = computed(() => {
  const chips = []
  if (filters.ioRange !== 'ALL') {
    chips.push({ key: 'ioRange', text: labelOf(ioRangeOptions, filters.ioRange) })
  }
  if (filters.nursingLevel !== 'ALL') {
    const lvl = labelOf(nursingFilterOptions, filters.nursingLevel)
    chips.push({ key: 'nursingLevel', text: `${lvl}护理` })
  }
  if (filters.careFlag !== 'ALL') {
    chips.push({ key: 'careFlag', text: labelOf(careFlagOptions, filters.careFlag) })
  }
  if (filters.nurseNames.length === 1) {
    const only = filters.nurseNames[0]
    chips.push({ key: 'nurses', text: `护士：${only === UNASSIGNED_NURSE ? '未分配' : only}` })
  } else if (filters.nurseNames.length > 1) {
    const first = filters.nurseNames[0]
    chips.push({
      key: 'nurses',
      text: `护士：${first === UNASSIGNED_NURSE ? '未分配' : first} +${filters.nurseNames.length - 1}`
    })
  }
  return chips
})

const activeFilterText = computed(() => {
  const parts = []
  if (keyword.value.trim()) parts.push(`关键词「${keyword.value.trim()}」`)
  activeFilterChips.value.forEach(c => parts.push(c.text))
  return parts.length ? parts.join(' · ') : '未设置筛选条件'
})

function resetPaging() {
  currentPage.value = 1
}

function setIoRange(value) {
  filters.ioRange = value
  resetPaging()
}

function setNursingFilter(value) {
  filters.nursingLevel = value
  // 附加状态只对一级护理有意义，切走时一并清掉，避免留下看不见但生效的条件
  if (value !== 'LEVEL_1') filters.careFlag = 'ALL'
  resetPaging()
}

function setCareFlag(value) {
  filters.careFlag = filters.careFlag === value ? 'ALL' : value
  resetPaging()
}

function toggleNurse(name) {
  const idx = filters.nurseNames.indexOf(name)
  if (idx >= 0) {
    filters.nurseNames.splice(idx, 1)
  } else {
    filters.nurseNames.push(name)
  }
  resetPaging()
}

function clearFilter(key) {
  if (key === 'ioRange') filters.ioRange = 'ALL'
  if (key === 'nursingLevel') {
    filters.nursingLevel = 'ALL'
    filters.careFlag = 'ALL'
  }
  if (key === 'careFlag') filters.careFlag = 'ALL'
  if (key === 'nurses') filters.nurseNames.splice(0, filters.nurseNames.length)
  resetPaging()
}

function resetFilters() {
  keyword.value = ''
  filters.ioRange = 'ALL'
  filters.nursingLevel = 'ALL'
  filters.careFlag = 'ALL'
  filters.nurseNames.splice(0, filters.nurseNames.length)
  resetPaging()
}

// 翻页后回到列表顶部，否则会停在上一页的滚动位置看「空白」
function scrollToListTop() {
  const query = uni.createSelectorQuery()
  query.select('#list-anchor').boundingClientRect()
  query.selectViewport().scrollOffset()
  query.exec((res) => {
    if (!res || !res[0] || !res[1]) return
    const top = res[1].scrollTop + res[0].top - uni.upx2px(8)
    uni.pageScrollTo({ scrollTop: Math.max(0, top), duration: 120 })
  })
}

function goPrevPage() {
  if (currentPage.value <= 1) return
  currentPage.value -= 1
  scrollToListTop()
}

function collapseRail() {
  railCollapsed.value = true
  railHoldUntil = 0
}

function expandRail() {
  railCollapsed.value = false
  railHoldUntil = Date.now() + 3000
}

function scrollToTop() {
  uni.pageScrollTo({ scrollTop: 0, duration: 200 })
  // 回到顶部顺手把轨道放出来，不用再多点一次
  railCollapsed.value = false
  railHoldUntil = Date.now() + 3000
}

// 下滑收轨道、上滑放轨道：护士往下看病人时轨道让位，往回翻时它自己回来
// 24rpx 死区，避免手抖或回弹时来回抽搐
onPageScroll((e) => {
  const top = e.scrollTop || 0
  if (top > 420) showBackTop.value = true
  else if (top < 360) showBackTop.value = false
  if (!pagerVisible.value) {
    lastScrollTop = top
    return
  }
  const now = Date.now()
  if (top < 160) {
    railCollapsed.value = false
  } else if (top > lastScrollTop + 24 && now > railHoldUntil) {
    railCollapsed.value = true
  } else if (top < lastScrollTop - 24) {
    railCollapsed.value = false
  }
  lastScrollTop = top
})

function goNextPage() {
  if (currentPage.value >= totalPages.value) return
  currentPage.value += 1
  scrollToListTop()
}

function choosePageSize() {
  uni.showActionSheet({
    itemList: PAGE_SIZE_CHOICES.map(n => `每页 ${n} 条`),
    success: (res) => {
      const size = PAGE_SIZE_CHOICES[res.tapIndex]
      if (!size || size === pageSize.value) return
      pageSize.value = size
      uni.setStorageSync(PAGE_SIZE_KEY, size)
      resetPaging()
      scrollToListTop()
    }
  })
}

watch(keyword, () => resetPaging())
watch(patientFilterScope, () => resetPaging())
watch(pageSize, () => resetPaging())
// 数据刷新或筛选后，页码可能越界（例如第 3 页只剩 1 页），回收到最后一页
watch(filteredPatients, () => {
  if (currentPage.value > totalPages.value) {
    currentPage.value = totalPages.value
  }
})

function toggleMissedFilter() {
  patientFilterScope.value = patientFilterScope.value === 'missed'
    ? (userStore.isHeadNurse ? 'all' : 'my')
    : 'missed'
}

function recordPulseText(p) {
  if (p.needIoRecord === 0) {
    return `未开测出入量医嘱 · 今日 ${p.todayRecordCount || 0} 笔`
  }
  const base = formatSinceLastRecord(p.lastRecordTime, p.hoursSinceLastRecord)
  const count = p.todayRecordCount || 0
  if (p.isMissed) {
    return `${base} · 今日 ${count} 笔 · 建议补记`
  }
  return `${base} · 今日 ${count} 笔`
}

// 卡片「更多」：低频操作收进 ActionSheet，避免误触出院
const showTransferModal = ref(false)
const transferTargetPatient = ref(null)
const pendingConfirmList = ref([])
const showConfirmTransferModal = ref(false)
const confirmTransferItem = ref(null)
const dischargedList = ref([])
const dischargedLoading = ref(false)

const isDischargedScope = computed(() => {
  return patientFilterScope.value === 'discharged_today' || patientFilterScope.value === 'discharged_month'
})

const filteredDischargedList = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  const base = dischargedList.value || []
  const list = !kw
    ? base
    : base.filter(item => {
        const hay = [item.patientName, item.bedNo, item.hospitalNo, item.toWardName, item.toBedNo]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return hay.includes(kw)
      })
  return list.slice()
})

function formatDischargeTime(val) {
  if (!val) return '-'
  return String(val).replace('T', ' ').slice(0, 16)
}

function goToDischargedDetail(item) {
  if (!item?.patientId) return
  const statusParam = encodeURIComponent(item.statusText || '')
  uni.navigateTo({
    url: `/pages/patient/detail?patientId=${item.patientId}&readonly=1&wardId=${item.wardId || ''}&dischargeStatus=${statusParam}`
  })
}

async function switchScope(scope) {
  patientFilterScope.value = scope
  if (scope === 'discharged_today' || scope === 'discharged_month') {
    await loadDischargedList(scope === 'discharged_today' ? 'today' : 'month')
  }
}

async function loadDischargedList(range) {
  const wardId = currentWard.value?.id
  if (!wardId) return
  dischargedLoading.value = true
  try {
    const list = await getDischargedPatientsApi(wardId, range)
    dischargedList.value = list || []
  } catch (e) {
    dischargedList.value = []
  } finally {
    dischargedLoading.value = false
  }
}

async function loadPendingConfirm(wardId) {
  if (!wardId || userStore.isPatient) return
  try {
    const list = await getPendingConfirmTransfersApi(wardId)
    pendingConfirmList.value = list || []
  } catch (e) {
    pendingConfirmList.value = []
  }
}

function openConfirmTransferModal(item) {
  if (!item?.isForMe) {
    uni.showToast({
      title: item?.confirmNurseName ? `待目标床责任护士（${item.confirmNurseName}）确认` : '暂无确认权限',
      icon: 'none'
    })
    return
  }
  confirmTransferItem.value = item
  showConfirmTransferModal.value = true
}

function onConfirmTransferSuccess(res) {
  showConfirmTransferModal.value = false
  uni.showToast({ title: res?.message || '已确认接收', icon: 'success' })
  if (currentWard.value?.id) {
    loadWardData(currentWard.value.id)
  }
}

function canTransferBed(p) {
  if (!p) return false
  if (userStore.isHeadNurse) return true
  const role = userStore.userInfo?.role || userStore.role
  if (role === 'HEAD_NURSE' || role === 'HOSPITAL_ADMIN' || role === 'SUPER_ADMIN') return true
  return !!p.isMyDuty
}

function openTransferModal(p) {
  transferTargetPatient.value = p
  showTransferModal.value = true
}

function onBedTransferSuccess(res) {
  showTransferModal.value = false
  if (!res) return
  if (res.status === 'APPLIED') {
    const pid = res.patientId
    const sameWard = currentWard.value && Number(res.toWardId) === Number(currentWard.value.id)
    if (sameWard) {
      patientList.value = patientList.value
        .map(item => (item.id === pid ? { ...item, bedId: res.toBedId, bedNo: res.toBedNo } : item))
        .sort((a, b) => compareBedNo(a.bedNo, b.bedNo))
      uni.showToast({ title: `已调至 ${res.toBedNo}`, icon: 'success' })
    } else {
      patientList.value = patientList.value.filter(item => item.id !== pid)
      uni.showToast({ title: `已调至 ${res.toWardName || ''} ${res.toBedNo}`, icon: 'success' })
    }
    if (currentWard.value?.id) {
      loadWardData(currentWard.value.id)
    }
  } else if (res.status === 'PENDING_CONFIRM') {
    uni.showToast({ title: res.message || '已提交，待目标责任护士确认', icon: 'none', duration: 2800 })
    if (currentWard.value?.id) {
      loadPendingConfirm(currentWard.value.id)
    }
  } else {
    uni.showToast({ title: res.message || `已预约调至 ${res.toBedNo}`, icon: 'none', duration: 2600 })
  }
}

const showMoreActionSheet = ref(false)
const moreActionPatient = ref(null)
const moreActionList = computed(() => {
  const p = moreActionPatient.value
  if (!p) return []
  const list = [
    { key: 'infusion', text: '记补液', icon: 'droplet', type: 'primary' },
    { key: 'detail', text: '查看流水详情', icon: 'clipboard' }
  ]
  if (canTransferBed(p)) {
    list.push({ key: 'transfer', text: '转科申请', icon: 'transfer' })
  }
  if (userStore.isHeadNurse) {
    list.push({ key: 'assign', text: '分配责任护士', icon: 'user' })
  }
  if (userStore.isHeadNurse || p.isMyDuty) {
    list.push({ key: 'discharge', text: '办理出院', icon: 'discharge', type: 'danger' })
  }
  return list
})

function openMoreActions(p) {
  moreActionPatient.value = p
  showMoreActionSheet.value = true
}

function onSelectMoreAction({ item }) {
  const p = moreActionPatient.value
  if (!p) return
  if (item.key === 'infusion') {
    handleCardInfusion(p)
  } else if (item.key === 'detail') {
    goToDetail(p.id)
  } else if (item.key === 'transfer') {
    openTransferModal(p)
  } else if (item.key === 'assign') {
    openAssignModal(p)
  } else if (item.key === 'discharge') {
    handleDischarge(p)
  }
}

// 仿Pad端：管辖床位选择弹窗状态
const showDutyBedModal = ref(false)
const dutyBedList = ref([])
const selectedDutyBedIds = ref([])
const isDutyBedSaving = ref(false)
const dutyBedKeyword = ref('')
const dutyBedPage = ref(1)
const dutyBedPageSize = ref(10)
const DUTY_BED_SIZE_OPTIONS = [10, 20, 50]

const filteredDutyBedList = computed(() => {
  const kw = dutyBedKeyword.value.trim().toLowerCase()
  if (!kw) return dutyBedList.value
  return dutyBedList.value.filter(b =>
    (b.bedNo && b.bedNo.toLowerCase().includes(kw)) ||
    (b.patientName && b.patientName.toLowerCase().includes(kw)) ||
    (b.currentNurseName && b.currentNurseName.toLowerCase().includes(kw))
  )
})

const dutyBedTotalPages = computed(() => {
  return Math.ceil(filteredDutyBedList.value.length / dutyBedPageSize.value) || 1
})

const pagedDutyBedList = computed(() => {
  const start = (dutyBedPage.value - 1) * dutyBedPageSize.value
  return filteredDutyBedList.value.slice(start, start + dutyBedPageSize.value)
})

const isAllDutyBedsSelected = computed(() => {
  if (filteredDutyBedList.value.length === 0) return false
  return filteredDutyBedList.value.every(b => selectedDutyBedIds.value.includes(b.bedId))
})

// 弹窗状态
const showWardModal = ref(false)
const showAssignModal = ref(false)
const currentAssignPatient = ref(null)
const nurseList = ref([])
const selectedNurseId = ref(null)

const showAddWardModal = ref(false)
const formWard = ref({ wardName: '', department: '', roomNo: '' })

const showAddBedModal = ref(false)
const formBed = ref({ bedNo: '' })

// 字典选项配置（与后台完全一致）
const patientTypeOptions = [
  { label: '成人', value: 'ADULT' },
  { label: '👶 婴儿', value: 'INFANT' }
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

const showAddPatientModal = ref(false)
const availableBeds = ref([])
const selectedBed = ref(null)
const selectedTubes = ref([])
const isPatientSaving = ref(false)

const formPatient = ref({
  hospitalNo: '',
  patientName: '',
  gender: 1,
  age: 50,
  patientType: 'ADULT',
  admissionType: 'ROUTINE',
  wardId: null,
  bedId: null,
  nursingLevel: 'LEVEL_2',
  needIoRecordBool: true,
  admissionDate: formatDate(),
  diagnosis: ''
})

const patientTypeIndex = computed(() => {
  const idx = patientTypeOptions.findIndex(o => o.value === formPatient.value.patientType)
  return idx >= 0 ? idx : 0
})
const currentPatientTypeLabel = computed(() => {
  const match = patientTypeOptions.find(o => o.value === formPatient.value.patientType)
  return match ? match.label : '成人'
})

const admissionTypeIndex = computed(() => {
  const idx = admissionTypeOptions.findIndex(o => o.value === formPatient.value.admissionType)
  return idx >= 0 ? idx : 0
})
const currentAdmissionTypeLabel = computed(() => {
  const match = admissionTypeOptions.find(o => o.value === formPatient.value.admissionType)
  return match ? match.label : '平诊'
})

const currentWardPickerIndex = computed(() => {
  const idx = wardList.value.findIndex(w => w.id === formPatient.value.wardId)
  return idx >= 0 ? idx : 0
})
const currentWardPickerLabel = computed(() => {
  const match = wardList.value.find(w => w.id === formPatient.value.wardId)
  return match ? match.wardName : '选择病区'
})

const currentBedPickerIndex = computed(() => {
  const idx = availableBeds.value.findIndex(b => b.id === formPatient.value.bedId)
  return idx >= 0 ? idx : 0
})

const nursingLevelIndex = computed(() => {
  const idx = nursingLevelOptions.findIndex(o => o.value === formPatient.value.nursingLevel)
  return idx >= 0 ? idx : 2
})
const currentNursingLevelLabel = computed(() => {
  const match = nursingLevelOptions.find(o => o.value === formPatient.value.nursingLevel)
  return match ? match.label : '二级护理'
})

function goToLoginFromGuest() {
  uni.navigateTo({ url: '/pages/auth/login' })
}

function goToBindFromGuest() {
  uni.navigateTo({ url: '/pages/auth/bind' })
}

function handleGuestFeatureTap() {
  if (!userStore.token) {
    uni.showModal({
      title: '需要登录',
      content: '该功能涉及院内患者护理数据，请先登录微信并核验临床身份后使用。',
      confirmText: '去登录',
      cancelText: '再看看',
      success: (res) => {
        if (res.confirm) {
          uni.navigateTo({ url: '/pages/auth/login' })
        }
      }
    })
  } else {
    uni.navigateTo({ url: '/pages/auth/bind' })
  }
}

function showClinicalGuideModal() {
  uni.showModal({
    title: '临床液体平衡出入量监测规范',
    content: '1. 入量统计范围：包含每日静脉输液、口服饮水、流质饮食、鼻饲管喂及输血等。\n2. 出量统计范围：包含尿量、各类引流液、大便含水量及呕吐物等。\n3. 统计周期：通常以每日 07:00 至次日 07:00 为完整 24 小时统计周期。\n4. 异常预警：24h 尿量 < 400ml 为少尿，< 100ml 为无尿，系统将自动标红提醒医护及时评估。',
    showCancel: false,
    confirmText: '我知道了'
  })
}

async function checkLoginAndLoad() {
  // 1. 合规要求：未登录或未绑定时不强制跳转，停留在首页展示游客浏览态
  if (!userStore.token || !userStore.isBound) {
    return
  }

  // 2. 患者角色定向到患者端专用视图
  if (userStore.isPatient) {
    uni.switchTab({ url: '/pages/patient-view/home' })
    return
  }

  await loadWardsAndData()
}

async function loadWardsAndData() {
  loadState.value = 'loading'
  let wards = []
  try {
    wards = await getWardsApi({ status: 1 })
  } catch (e) {
    console.error('加载病区失败', e)
    loadState.value = 'error'
    return
  }
  // 确保工作台切换病区弹窗只显示正常启用的病区
  wardList.value = (wards || []).filter(w => w.status === undefined || w.status === 1)
  if (wardList.value && wardList.value.length > 0) {
    const list = wardList.value
    // 智能定位病区（满足图2需求）：
    // 1. 核心第一优先级：当前登录护士绑定的专属病区（若护士和病区已绑定，默认必展示其所在病区）
    let targetWard = null
    if (userStore.userInfo?.wardId) {
      targetWard = list.find(w => w.id === Number(userStore.userInfo.wardId))
    } else if (userStore.userInfo?.wardName) {
      targetWard = list.find(w => w.wardName === userStore.userInfo.wardName || w.wardName.includes(userStore.userInfo.wardName))
    }

    // 2. 本地缓存记录（仅当护士未绑定病区，或在当前会话中主动切换后保持）
    if (!targetWard) {
      const cachedWardId = uni.getStorageSync('selected_ward_id')
      targetWard = cachedWardId ? list.find(w => w.id === Number(cachedWardId)) : null
    }

    // 3. 匹配当前护士所属科室/楼宇
    if (!targetWard && userStore.userInfo?.department) {
      const nurseDept = userStore.userInfo.department
      targetWard = list.find(w => w.department === nurseDept || w.wardName.includes(nurseDept) || (w.building && nurseDept.includes(w.building)))
    }

    // 4. 兜底优先选择启用的首个病区
    if (!targetWard) {
      targetWard = list[0]
    }

    currentWard.value = targetWard
    uni.setStorageSync('selected_ward_id', targetWard.id)
    await loadWardData(currentWard.value.id)
  }
}

async function loadWardData(wardId) {
  if (!wardId) return
  if (!patientList.value.length) {
    loadState.value = 'loading'
  }
  try {
    const data = await getWardOverviewApi(wardId)
    overview.value = data
    patientList.value = (data.patients || []).slice().sort((a, b) => compareBedNo(a.bedNo, b.bedNo))
    loadState.value = 'ready'
    loadCorrections(wardId)
    loadPendingHandover(wardId)
    loadPendingConfirm(wardId)
    if (isDischargedScope.value) {
      loadDischargedList(patientFilterScope.value === 'discharged_today' ? 'today' : 'month')
    }
  } catch (e) {
    console.error(e)
    // 只有首次加载（还没有任何数据）才整页报错，刷新失败保留旧数据
    if (!patientList.value.length) {
      loadState.value = 'error'
    }
  }
}

async function loadPendingHandover(wardId) {
  if (!wardId || userStore.isPatient) return
  try {
    const res = await getShiftHandoverPendingApi(wardId)
    if (res && typeof res.pendingCount === 'number') {
      pendingHandoverCount.value = res.pendingCount
    } else {
      const items = (res && res.items) || []
      pendingHandoverCount.value = items.filter((i) => i.status === 'SUBMITTED').length
    }
  } catch (e) {
    // 角标失败不影响主流程
    pendingHandoverCount.value = 0
  }
}

function goToBedSheet() {
  uni.navigateTo({
    url: '/pages/handover/bed-sheet'
  })
}

function goToShiftReceive() {
  uni.navigateTo({
    url: '/pages/handover/receive'
  })
}

function reloadCurrentWard() {
  if (currentWard.value) {
    loadWardData(currentWard.value.id)
  }
}

function openWardPicker() {
  showWardModal.value = true
}

function selectWard(w) {
  currentWard.value = w
  uni.setStorageSync('selected_ward_id', w.id)
  showWardModal.value = false
  // 换病区后旧的筛选条件会误伤新病区的名单，直接清空
  resetFilters()
  loadWardData(w.id)
}

function goToNurseManage() {
  uni.navigateTo({
    url: '/pages/nurse/list'
  })
}

function goToDetail(patientId) {
  uni.navigateTo({
    url: `/pages/patient/detail?patientId=${patientId}`
  })
}

function goToRecord(patientId, type) {
  // T1-07: 保存当前可录入床位队列，供录入页顶部「上一床 / 下一床」床旁连录使用
  try {
    const queueIds = displayPatientList.value
      .filter(p => p.isMyDuty || userStore.isHeadNurse)
      .map(p => p.id)
    uni.setStorageSync('duty_patient_queue', queueIds)
  } catch (e) {}
  uni.navigateTo({
    url: `/pages/record/${type}?patientId=${patientId}`
  })
}

// 护士卡片点击录入：未管辖则阻止并引导认领
function handleCardRecord(p, type) {
  if (!p.isMyDuty && !userStore.isHeadNurse) {
    uni.showModal({
      title: '非当班管辖床位',
      content: `您当前未管辖【${p.bedNo} - ${p.patientName}】（或已交班取消勾选），无法为其录入数据，仅支持查阅流水！如需记录，请在顶部点击【选择床位】认领。`,
      confirmText: '去认领床位',
      cancelText: '仅查阅',
      success: (res) => {
        if (res.confirm) {
          openDutyBedModal()
        } else {
          goToDetail(p.id)
        }
      }
    })
    return
  }
  goToRecord(p.id, type)
}

function goToInfusionList() {
  uni.navigateTo({
    url: '/pages/infusion/list'
  })
}

function goToSpecialHandover() {
  uni.navigateTo({
    url: '/pages/handover/special-record'
  })
}

function goToSchedule() {
  const wid = currentWard.value?.id ? `?wardId=${currentWard.value.id}` : ''
  uni.navigateTo({
    url: `/pages/schedule/index${wid}`
  })
}

function handleCardInfusion(p) {
  if (!p.isMyDuty && !userStore.isHeadNurse) {
    uni.showModal({
      title: '非当班管辖床位',
      content: `您当前未管辖【${p.bedNo} - ${p.patientName}】，无法为其登记补液！如需登记，请在顶部点击【选择床位】认领。`,
      confirmText: '去认领床位',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          openDutyBedModal()
        }
      }
    })
    return
  }
  uni.navigateTo({
    url: `/pages/infusion/add?patientId=${p.id}&bedNo=${encodeURIComponent(p.bedNo)}&patientName=${encodeURIComponent(p.patientName)}&hospitalNo=${p.hospitalNo || ''}`
  })
}

// 打开仿 Pad 端选择管辖床位弹窗
async function openDutyBedModal() {
  if (!currentWard.value) return
  uni.showLoading({ title: '加载床位中...' })
  try {
    const res = await getMyAssignmentsApi(currentWard.value.id)
    dutyBedList.value = res?.beds || []
    dutyBedKeyword.value = ''
    dutyBedPage.value = 1
    selectedDutyBedIds.value = (res?.beds || [])
      .filter(b => b.isAssignedToThisNurse)
      .map(b => b.bedId)
    showDutyBedModal.value = true
  } catch (e) {
    console.error(e)
    uni.showToast({ title: '加载床位失败', icon: 'none' })
  } finally {
    uni.hideLoading()
  }
}

// 单选/反选床位
function toggleDutyBed(bedId) {
  const idx = selectedDutyBedIds.value.indexOf(bedId)
  if (idx >= 0) {
    selectedDutyBedIds.value.splice(idx, 1)
  } else {
    selectedDutyBedIds.value.push(bedId)
  }
}

function onDutyBedSearchInput() {
  dutyBedPage.value = 1
}

function clearDutyBedSearch() {
  dutyBedKeyword.value = ''
  dutyBedPage.value = 1
}

function goDutyBedPage(p) {
  if (p < 1 || p > dutyBedTotalPages.value || p === dutyBedPage.value) return
  dutyBedPage.value = p
}

function chooseDutyBedPageSize() {
  uni.showActionSheet({
    itemList: DUTY_BED_SIZE_OPTIONS.map(n => `${n} 条/页`),
    success: (res) => {
      const next = DUTY_BED_SIZE_OPTIONS[res.tapIndex]
      if (!next || next === dutyBedPageSize.value) return
      dutyBedPageSize.value = next
      dutyBedPage.value = 1
    }
  })
}

// 全选/清空床位（按当前筛选范围）
function toggleSelectAllDutyBeds() {
  const targetIds = filteredDutyBedList.value.map(b => b.bedId)
  if (isAllDutyBedsSelected.value) {
    selectedDutyBedIds.value = selectedDutyBedIds.value.filter(id => !targetIds.includes(id))
  } else {
    const merged = new Set([...selectedDutyBedIds.value, ...targetIds])
    selectedDutyBedIds.value = Array.from(merged)
  }
}

// 保存管辖床位分配（勾选接班不覆盖他人，取消勾选解除管辖）
async function handleSaveDutyBeds() {
  if (!currentWard.value) return
  isDutyBedSaving.value = true
  try {
    await claimMyDutyBedsApi({
      wardId: currentWard.value.id,
      bedIds: selectedDutyBedIds.value
    })
    uni.showToast({ title: '管辖床位已更新', icon: 'success' })
    showDutyBedModal.value = false
    await loadWardData(currentWard.value.id)
  } catch (e) {
    console.error(e)
  } finally {
    isDutyBedSaving.value = false
  }
}

// 护士长：分配责任护士
async function openAssignModal(p) {
  currentAssignPatient.value = p
  selectedNurseId.value = p.assignedNurseId || null
  const nurses = await getActiveNursesApi()
  nurseList.value = nurses || []
  showAssignModal.value = true
}

async function confirmAssignNurse() {
  if (!selectedNurseId.value) {
    uni.showToast({ title: '请选择责任护士', icon: 'none' })
    return
  }
  try {
    await assignNurseApi(currentAssignPatient.value.id, selectedNurseId.value)
    uni.showToast({ title: '分配责任护士成功', icon: 'success' })
    showAssignModal.value = false
    loadWardData(currentWard.value.id)
  } catch (e) {
    console.error(e)
  }
}

// 护士长：办理出院
function handleDischarge(p) {
  uni.showModal({
    title: '办理出院确认',
    content: `确认将【${p.bedNo} - ${p.patientName}】办理出院并释放其床位吗？`,
    success: async (res) => {
      if (res.confirm) {
        await dischargePatientApi(p.id)
        uni.showToast({ title: '已办理出院', icon: 'success' })
        loadWardData(currentWard.value.id)
      }
    }
  })
}

// 护士长：新建病房
async function handleAddWard() {
  if (!formWard.value.wardName || !formWard.value.department) {
    uni.showToast({ title: '请填写病房名称及科室', icon: 'none' })
    return
  }
  await createWardApi(formWard.value)
  uni.showToast({ title: '创建病房成功', icon: 'success' })
  showAddWardModal.value = false
  formWard.value = { wardName: '', department: '', roomNo: '' }
  loadWardsAndData()
}

// 护士长：新建床位
function openAddBedModal() {
  showAddBedModal.value = true
}

async function handleAddBed() {
  if (!formBed.value.bedNo.trim()) {
    uni.showToast({ title: '请输入床位号', icon: 'none' })
    return
  }
  await createBedApi({
    wardId: currentWard.value.id,
    bedNo: formBed.value.bedNo.trim()
  })
  uni.showToast({ title: '添加床位成功', icon: 'success' })
  showAddBedModal.value = false
  formBed.value.bedNo = ''
  loadWardData(currentWard.value.id)
}

// 所有护士通用：录入住院病患档案
async function openAddPatientModal() {
  showAddPatientModal.value = true
}

function onPatientModalSaved() {
  reloadCurrentWard()
}

async function loadAvailableBeds(wardId) {
  try {
    const beds = await getBedsByWardApi(wardId)
    // 筛选当前病区的空床
    availableBeds.value = (beds || []).filter(b => b.status === 0)
    // 床位必须由录入人亲自选择，避免默认占用第一张空床
    selectedBed.value = null
    formPatient.value.bedId = null
  } catch (e) {
    console.error('加载空床异常', e)
    availableBeds.value = []
    selectedBed.value = null
    formPatient.value.bedId = null
  }
}

function onPatientTypePick(e) {
  const idx = e.detail.value
  formPatient.value.patientType = patientTypeOptions[idx].value
}

function onAdmissionTypePick(e) {
  const idx = e.detail.value
  formPatient.value.admissionType = admissionTypeOptions[idx].value
}

function onNursingLevelPick(e) {
  const idx = e.detail.value
  formPatient.value.nursingLevel = nursingLevelOptions[idx].value
}

async function onFormWardPick(e) {
  const idx = e.detail.value
  const targetW = wardList.value[idx]
  if (targetW) {
    formPatient.value.wardId = targetW.id
    await loadAvailableBeds(targetW.id)
  }
}

function onBedPick(e) {
  const idx = e.detail.value
  selectedBed.value = availableBeds.value[idx]
  formPatient.value.bedId = selectedBed.value ? selectedBed.value.id : null
}

function toggleTube(tubeVal) {
  const idx = selectedTubes.value.indexOf(tubeVal)
  if (idx >= 0) {
    selectedTubes.value.splice(idx, 1)
  } else {
    selectedTubes.value.push(tubeVal)
  }
}

async function handleAddPatient() {
  if (!formPatient.value.hospitalNo.trim()) {
    uni.showToast({ title: '请填写住院号', icon: 'none' })
    return
  }
  if (!formPatient.value.patientName.trim()) {
    uni.showToast({ title: '请填写病患姓名', icon: 'none' })
    return
  }
  if (!formPatient.value.wardId) {
    uni.showToast({ title: '请选择所属病房', icon: 'none' })
    return
  }
  if (!formPatient.value.bedId) {
    uni.showToast({ title: '请选择所在空闲床位', icon: 'none' })
    return
  }

  isPatientSaving.value = true
  try {
    const payload = {
      hospitalNo: formPatient.value.hospitalNo.trim(),
      patientName: formPatient.value.patientName.trim(),
      gender: formPatient.value.gender,
      age: Number(formPatient.value.age) || 50,
      patientType: formPatient.value.patientType,
      admissionType: formPatient.value.admissionType,
      wardId: formPatient.value.wardId,
      bedId: formPatient.value.bedId,
      bedNo: selectedBed.value?.bedNo || '',
      nursingLevel: formPatient.value.nursingLevel,
      needIoRecord: formPatient.value.needIoRecordBool ? 1 : 0,
      drainageTubes: selectedTubes.value.join(','),
      admissionDate: formPatient.value.admissionDate,
      diagnosis: formPatient.value.diagnosis.trim()
    }
    await createPatientApi(payload)
    uni.showToast({ title: '病患档案录入成功', icon: 'success' })
    showAddPatientModal.value = false
    if (currentWard.value) {
      await loadWardData(currentWard.value.id)
    }
  } catch (e) {
    console.error('建档异常', e)
  } finally {
    isPatientSaving.value = false
  }
}

onMounted(() => {
  checkLoginAndLoad()
})

// 患者随时可能说「记错了」，护士一直停在首页时也要能看到。
// 只在首页可见时每分钟拉一次待核对列表，量很小（通常 0-5 条），切走就停。
let correctionTimer = null

function startCorrectionPolling() {
  stopCorrectionPolling()
  correctionTimer = setInterval(() => {
    if (currentWard.value && !userStore.isPatient) {
      loadCorrections(currentWard.value.id)
    }
  }, 60000)
}

function stopCorrectionPolling() {
  if (correctionTimer) {
    clearInterval(correctionTimer)
    correctionTimer = null
  }
}

onShow(() => {
  syncRoleTabBar()
  syncOfflineMeta()
  if (!userStore.token || !userStore.isBound) {
    stopCorrectionPolling()
    return
  }
  if (userStore.isPatient) {
    uni.switchTab({ url: '/pages/patient-view/home' })
    return
  }
  if (currentWard.value) {
    loadWardData(currentWard.value.id)
  } else {
    loadWardsAndData()
  }
  startCorrectionPolling()
})

onHide(() => {
  stopCorrectionPolling()
})

onUnload(() => {
  stopCorrectionPolling()
  if (railAwakeTimer) {
    clearTimeout(railAwakeTimer)
    railAwakeTimer = null
  }
})

onPullDownRefresh(async () => {
  if (currentWard.value) {
    await loadWardData(currentWard.value.id)
  }
  uni.stopPullDownRefresh()
})
</script>

<style>
.container {
  padding: 24rpx;
}

.header-card {
  position: relative;
  overflow: hidden;
  background: radial-gradient(circle at 92% 8%, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 42%),
              linear-gradient(135deg, #2B6DE5 0%, #1E54C7 100%);
  color: #FFFFFF;
  border-radius: 20rpx;
  padding: 28rpx 24rpx 24rpx;
  box-shadow: 0 8rpx 24rpx rgba(43, 109, 229, 0.16);
}

.top-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 22rpx;
}

.ward-selector {
  display: flex;
  align-items: center;
  gap: 8rpx;
  min-width: 0;
  flex: 1;
}

.ward-name {
  font-size: 34rpx;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.role-pill {
  font-size: 22rpx;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  font-weight: 500;
}

.role-pill.head {
  background: #FAAD14;
  color: #FFFFFF;
}

.role-pill.nurse {
  background: #07C160;
  color: #FFFFFF;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

/* 建档入口：护士现场最常用的动作，必须一直可见 */
.add-patient-btn {
  display: flex;
  align-items: center;
  gap: 6rpx;
  background: #FFFFFF;
  color: #2B6DE5;
  font-size: 26rpx;
  font-weight: 600;
  border-radius: 999rpx;
  padding: 8rpx 20rpx;
  min-height: 54rpx;
}

.missed-banner {
  display: flex;
  align-items: center;
  gap: 10rpx;
  background: #FFF7E6;
  border: 1rpx solid #FFE58F;
  border-radius: 12rpx;
  padding: 16rpx 20rpx;
  margin-top: 16rpx;
}

.missed-icon-svg,
.correction-icon-svg {
  flex-shrink: 0;
}

.missed-text {
  flex: 1;
  font-size: 25rpx;
  color: #AD4E00;
  font-weight: 500;
}

.missed-action-wrap,
.correction-action-wrap {
  display: flex;
  align-items: center;
  gap: 4rpx;
  flex-shrink: 0;
}

.missed-action {
  font-size: 24rpx;
  color: #D48806;
  font-weight: 600;
}

.record-pulse {
  display: flex;
  align-items: center;
  margin-bottom: 16rpx;
  background: #f7f9fc;
  border-radius: 10rpx;
  padding: 10rpx 16rpx;
}

.record-pulse.missed {
  background: #fff7e6;
  border: 1rpx solid #ffe58f;
}

.pulse-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  margin-right: 10rpx;
  flex-shrink: 0;
}

.dot-ok { background: #52c41a; }
.dot-warn { background: #fa8c16; }

.pulse-text {
  font-size: 24rpx;
  color: #595959;
  flex: 1;
}

.record-pulse.missed .pulse-text {
  color: #ad4e00;
  font-weight: 500;
}

.offline-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #E8F0FE;
  border: 1rpx solid #BFDBFE;
  border-radius: 12rpx;
  padding: 14rpx 20rpx;
  margin-top: 12rpx;
}

.offline-left,
.offline-right {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.offline-text {
  font-size: 24rpx;
  color: #2159C4;
}

.offline-retry {
  font-size: 24rpx;
  color: #2B6DE5;
  font-weight: 600;
}

.stats-row {
  display: flex;
  justify-content: space-between;
  background: rgba(255, 255, 255, 0.16);
  border: 1rpx solid rgba(255, 255, 255, 0.18);
  border-radius: 16rpx;
  padding: 22rpx 12rpx;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
}

.stat-item.clickable {
  cursor: pointer;
}

.stat-num {
  font-size: 42rpx;
  font-weight: 700;
  line-height: 1.15;
}

.stat-label {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.92);
  margin-top: 8rpx;
  white-space: nowrap;
}

.color-in { color: #a0d911; }
.color-out { color: #ffd666; }
.color-danger { color: #ff7875; }

.admin-action-bar {
  display: flex;
  flex-direction: column;
  background-color: #ffffff;
  border-radius: 16rpx;
  padding: 20rpx 24rpx;
  margin: 20rpx 0 16rpx 0;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.04);
}

.bar-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}

.nurse-manage-btn {
  background-color: #e6f4ff !important;
  color: #1677ff !important;
  font-weight: 500;
  border: 1rpx solid #91caff !important;
}

.bar-title {
  font-size: 28rpx;
  font-weight: bold;
  color: #262626;
}

.admin-btns {
  display: flex;
  justify-content: flex-end;
  gap: 12rpx;
}

.m-btn.small {
  font-size: 22rpx;
  padding: 4rpx 16rpx;
  border-radius: 20rpx;
  margin: 0;
}

.m-btn.outline {
  background: #ffffff;
  color: #1677ff;
  border: 1px solid #1677ff;
}

.m-btn.primary {
  background: #1677ff;
  color: #ffffff;
}

.section-header {
  margin: 20rpx 0 14rpx 0;
  width: 100%;
}

.tab-switch-row {
  display: flex;
  align-items: center;
  width: 100%;
  box-sizing: border-box;
  background: #f1f5f9;
  border-radius: 22rpx;
  padding: 6rpx;
  gap: 4rpx;
}

.scope-tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 23rpx;
  color: #475569;
  padding: 13rpx 4rpx;
  border-radius: 18rpx;
  transition: all 0.2s;
  white-space: nowrap;
  gap: 6rpx;
}

.scope-tab.active {
  background: #ffffff;
  color: #2563eb;
  font-weight: 700;
  box-shadow: 0 2rpx 8rpx rgba(15, 23, 42, 0.08);
}

.tab-badge {
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 8rpx;
  border-radius: 999rpx;
  background: #e2e8f0;
  color: #475569;
  font-size: 20rpx;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.scope-tab.active .tab-badge {
  background: #dbeafe;
  color: #2563eb;
}

.tab-badge.badge-alert {
  background: #fee2e2;
  color: #ef4444;
}

.scope-tab.tab-alert.alert-active {
  background: #ffffff !important;
  color: #ef4444 !important;
  font-weight: 700;
  box-shadow: 0 2rpx 8rpx rgba(239, 68, 68, 0.14);
}

.scope-tab.tab-alert.alert-active .tab-badge.badge-alert {
  background: #fee2e2 !important;
  color: #ef4444 !important;
}

.section-title {
  font-size: 30rpx;
  font-weight: bold;
  color: #262626;
}

/* ===== 检索与筛选（融合式一体圆角条） ===== */
.filter-bar {
  display: flex;
  align-items: center;
  margin: 14rpx 0 0 0;
}

.search-box {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  height: 78rpx;
  padding: 0 20rpx 0 24rpx;
  background: #f1f5f9;
  border: 1rpx solid #e2e8f0;
  border-radius: 22rpx;
}

.search-icon {
  font-size: 24rpx;
  margin-right: 12rpx;
  opacity: 0.5;
}

.search-input {
  flex: 1;
  min-width: 0;
  height: 78rpx;
  font-size: 25rpx;
  color: #1f2329;
}

.search-ph {
  font-size: 25rpx;
  color: #94a3b8;
}

.search-clear {
  width: 32rpx;
  height: 32rpx;
  margin-left: 8rpx;
  border-radius: 50%;
  background: #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18rpx;
  color: #64748b;
  flex-shrink: 0;
}

.search-divider {
  width: 2rpx;
  height: 30rpx;
  background: #cbd5e1;
  margin: 0 18rpx;
  flex-shrink: 0;
}

.filter-entry {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 6rpx;
  height: 78rpx;
  padding: 0 6rpx;
  background: transparent;
  font-size: 25rpx;
  color: #2563eb;
  font-weight: 600;
}

.filter-entry.active {
  color: #1d4ed8;
}

.filter-entry-hover {
  opacity: 0.75;
}

.fe-caret {
  font-size: 22rpx;
  line-height: 1;
}

.fe-badge {
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 7rpx;
  border-radius: 15rpx;
  background: #2563eb;
  color: #ffffff;
  font-size: 19rpx;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
}

.fe-caret {
  font-size: 16rpx;
  color: #94a3b8;
}

/* 已选条件摘要 */
.active-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10rpx;
  margin-top: 14rpx;
}

.af-chip {
  display: flex;
  align-items: center;
  gap: 8rpx;
  height: 48rpx;
  padding: 0 14rpx 0 16rpx;
  border-radius: 24rpx;
  background: #eef5ff;
  border: 1rpx solid #d3e4ff;
  font-size: 21rpx;
  color: #1677ff;
}

.af-chip-hover {
  background: #e0edff;
}

.af-x {
  font-size: 16rpx;
  color: #7cabf0;
}

.af-reset {
  font-size: 21rpx;
  color: #94a3b8;
  padding: 0 6rpx;
}

/* 筛选面板 */
.filter-panel {
  margin-top: 16rpx;
  padding: 22rpx 22rpx 20rpx 22rpx;
  background: #ffffff;
  border: 1rpx solid #eef2f8;
  border-radius: 24rpx;
  box-shadow: 0 6rpx 24rpx rgba(15, 23, 42, 0.05);
  animation: fpIn 0.18s ease-out;
}

@keyframes fpIn {
  from { opacity: 0; transform: translateY(-8rpx); }
  to { opacity: 1; transform: translateY(0); }
}

.fp-group {
  margin-bottom: 22rpx;
  padding-bottom: 22rpx;
  border-bottom: 1rpx dashed #eef2f8;
}

.fp-group--last {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: none;
}

.fp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14rpx;
}

.fp-title {
  font-size: 23rpx;
  font-weight: bold;
  color: #334155;
}

.fp-hint {
  font-size: 20rpx;
  color: #a8b6c9;
}

.fp-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.fp-chip {
  display: flex;
  align-items: center;
  gap: 6rpx;
  height: 54rpx;
  padding: 0 20rpx;
  border-radius: 27rpx;
  background: #f4f7fb;
  border: 1rpx solid transparent;
  font-size: 22rpx;
  color: #475569;
  box-sizing: border-box;
}

.fp-chip-hover {
  background: #e9eef7;
}

.fp-chip.on {
  background: #e8f1ff;
  border-color: #b9d6ff;
  color: #1677ff;
  font-weight: bold;
}

.fp-chip.on.warn {
  background: #fff4e6;
  border-color: #ffd591;
  color: #d46b08;
}

.fp-chip.on.danger {
  background: #fff1f0;
  border-color: #ffb3b3;
  color: #cf1322;
}

.fp-chip--even {
  flex: 1 1 0;
  justify-content: center;
  padding: 0 6rpx;
}

.fp-num {
  font-size: 19rpx;
  opacity: 0.6;
}

.fp-sub {
  margin-top: 14rpx;
  padding: 14rpx 16rpx 16rpx 16rpx;
  background: #f8fbff;
  border: 1rpx solid #eaf2ff;
  border-radius: 18rpx;
}

.fp-sub-title {
  display: block;
  font-size: 20rpx;
  color: #7c93b3;
  margin-bottom: 12rpx;
}

/* 护士多选：沿用交班页 nurse-pick-chip 的滚动 + 胶囊样式，超过 5 行可滚动 */
.fp-nurses {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  max-height: 240rpx;
  overflow-y: auto;
}

.fp-empty {
  font-size: 21rpx;
  color: #a8b6c9;
}

.fp-foot {
  display: flex;
  gap: 14rpx;
  margin-top: 24rpx;
}

.fp-btn {
  height: 68rpx;
  border-radius: 34rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 23rpx;
}

.fp-btn.ghost {
  flex: 0 0 180rpx;
  background: #f4f7fb;
  color: #64748b;
}

.fp-btn.primary {
  flex: 1;
  background: #1677ff;
  color: #ffffff;
  font-weight: bold;
  box-shadow: 0 6rpx 16rpx rgba(22, 119, 255, 0.24);
}

.fp-btn-hover {
  background: #e9eef7;
}

.fp-btn-primary-hover {
  background: #0d5fd6;
}

/* 结果行 */
.result-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 20rpx 4rpx 4rpx 4rpx;
  padding-bottom: 16rpx;
  border-bottom: 1rpx solid #eef2f7;
  font-size: 25rpx;
  color: #1e293b;
}

.result-left {
  display: flex;
  align-items: baseline;
}

.result-main {
  font-weight: 600;
  color: #0f172a;
}

.result-num {
  color: #0f172a;
  font-weight: 700;
}

.result-sub {
  font-size: 23rpx;
  color: #64748b;
}

.result-abnormal {
  display: flex;
  align-items: center;
  gap: 8rpx;
  font-size: 24rpx;
  color: #ef4444;
  font-weight: 500;
}

.result-dot {
  font-size: 16rpx;
  line-height: 1;
}

/* ===== 右侧悬浮分页轨道 ===== */
/* 常态保持清晰的白色胶囊卡片样式，避免上下滑动时突然变透明 */
.page-rail {
  position: fixed;
  right: 8rpx;
  top: 50%;
  transform: translateY(-50%);
  width: 68rpx;
  padding: 6rpx 0 4rpx 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  background: rgba(255, 255, 255, 0.96);
  border: 1rpx solid #e6ecf5;
  border-radius: 42rpx;
  box-shadow: 0 8rpx 28rpx rgba(15, 23, 42, 0.14);
  opacity: 1;
  z-index: 90;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

/* 唤醒态：手指按下（小程序）/ 指针悬停（H5），轻微强化投影 */
.page-rail.rail-awake {
  background: #ffffff;
  border-color: #dbe5f3;
  box-shadow: 0 10rpx 30rpx rgba(15, 23, 42, 0.18);
  opacity: 1;
}

/* #ifdef H5 */
.page-rail:hover {
  background: #ffffff;
  border-color: #dbe5f3;
  box-shadow: 0 10rpx 30rpx rgba(15, 23, 42, 0.18);
  opacity: 1;
}
/* #endif */

/* 收起态：贴右窄条，保持清晰白底与「这里能点」的可见度 */
.page-rail.rail-collapsed {
  right: 6rpx;
  width: 56rpx;
  padding: 14rpx 0;
  border-radius: 28rpx;
  background: rgba(255, 255, 255, 0.96);
  border-color: #e6ecf5;
  box-shadow: 0 6rpx 20rpx rgba(15, 23, 42, 0.12);
  opacity: 1;
}

.page-rail.rail-collapsed.rail-awake {
  background: #ffffff;
  border-color: #dbe5f3;
  box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, 0.16);
  opacity: 1;
}

/* #ifdef H5 */
.page-rail.rail-collapsed:hover {
  background: #ffffff;
  border-color: #dbe5f3;
  box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, 0.16);
  opacity: 1;
}
/* #endif */

/* 收起手柄：贴在轨道顶端，箭头朝右表示「往右收」 */
.rail-fold {
  width: 68rpx;
  height: 44rpx;
  border-radius: 41rpx 41rpx 0 0;
  border-bottom: 1rpx solid #f2f6fb;
  display: flex;
  align-items: center;
  justify-content: center;
}

.rail-fold-icon {
  width: 12rpx;
  height: 12rpx;
  border-left: 3rpx solid #b3c0d1;
  border-top: 3rpx solid #b3c0d1;
  border-radius: 2rpx 0 0 0;
  transform: rotate(135deg);
  margin-left: -4rpx;
}

.rail-fold-hover {
  background: #f1f5f9;
}

.rail-tab {
  width: 100%;
  padding: 4rpx 0 2rpx 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  border-radius: 22rpx;
}

.rail-tab-hover {
  background: #f1f5f9;
}

.rail-tab-icon {
  width: 12rpx;
  height: 12rpx;
  border-left: 3rpx solid #b3c0d1;
  border-top: 3rpx solid #b3c0d1;
  border-radius: 2rpx 0 0 0;
  transform: rotate(-45deg);
  margin-left: -3rpx;
  margin-bottom: 4rpx;
}

.rail-tab-cur {
  font-size: 26rpx;
  font-weight: bold;
  color: #1677ff;
  line-height: 1.1;
}

.rail-tab-total {
  font-size: 15rpx;
  color: #94a3b8;
  line-height: 1.1;
  margin-top: 1rpx;
}

.rail-btn {
  width: 56rpx;
  height: 56rpx;
  border-radius: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20rpx;
  color: #334155;
}

.rail-btn.disabled {
  color: #cbd5e1;
}

.rail-btn-hover {
  background: #f1f5f9;
}

.rail-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4rpx 0 2rpx 0;
}

.rail-cur {
  font-size: 28rpx;
  font-weight: bold;
  color: #1f2329;
  line-height: 1.1;
}

.rail-total {
  font-size: 17rpx;
  color: #94a3b8;
}

.rail-divider {
  width: 36rpx;
  height: 1rpx;
  background: #eef2f8;
  margin: 4rpx 0;
}

.rail-size {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 5rpx 4rpx 3rpx 4rpx;
  border-radius: 18rpx;
}

.rail-size-num {
  font-size: 24rpx;
  font-weight: bold;
  color: #1677ff;
  line-height: 1.1;
}

.rail-size-txt {
  font-size: 16rpx;
  color: #94a3b8;
}

/* ===== 回到顶部 ===== */
.back-top {
  position: fixed;
  right: 8rpx;
  bottom: calc(128rpx + env(safe-area-inset-bottom));
  width: 72rpx;
  height: 72rpx;
  border-radius: 36rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  border: 1rpx solid #d8e2f0;
  box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, 0.18);
  z-index: 95;
  animation: backTopIn 0.2s ease-out;
}

@keyframes backTopIn {
  from { opacity: 0; transform: translateY(12rpx); }
  to { opacity: 1; transform: translateY(0); }
}

.back-top-hover {
  background: #f1f5f9;
}

/* 箭头用两条边画折角，避免引入图标资源 */
.back-top-arrow {
  width: 16rpx;
  height: 16rpx;
  border-left: 4rpx solid #1677ff;
  border-top: 4rpx solid #1677ff;
  border-radius: 2rpx 0 0 0;
  transform: rotate(45deg);
  margin-top: 2rpx;
  margin-bottom: 8rpx;
}

.back-top-txt {
  font-size: 18rpx;
  line-height: 1;
  color: #64748b;
}

.patient-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

/* 轨道改为遮盖：不再给列表留右槽，卡片用满宽度，轨道浮在卡片上方 */

.patient-card {
  background: #FFFFFF;
  border-radius: 16rpx;
  /* 右侧 48rpx 是留给悬浮轨道的安全区：卡片用满宽度，只让内容不去贴轨道 */
  padding: 24rpx 48rpx 24rpx 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
  border: 1rpx solid #EBEDF0;
}

.card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 16rpx;
}

.card-top-left {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: stretch;
  gap: 18rpx;
}

.bed-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: stretch;
  min-width: 96rpx;
  min-height: 84rpx;
  background: #E8F0FE;
  color: #2B6DE5;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  padding: 0 16rpx;
  border-radius: 12rpx;
  font-size: 30rpx;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
  text-align: center;
  box-sizing: border-box;
}

.patient-identity {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6rpx;
}

.patient-name {
  font-size: 34rpx;
  font-weight: 600;
  color: #1A1A1A;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hospital-no {
  font-size: 24rpx;
  color: #666666;
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-tags {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  gap: 10rpx;
  flex-shrink: 0;
}

.tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  text-align: center;
  white-space: nowrap;
  font-size: 23rpx;
  font-weight: 700;
  min-width: 144rpx;
  height: 46rpx;
  padding: 0 18rpx;
  border-radius: 12rpx;
  line-height: 1;
  box-sizing: border-box;
}

.tag-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  flex-shrink: 0;
}

.tag.bound {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1rpx solid #dbeafe;
}
.tag.bound .tag-dot {
  background: #3b82f6;
}

.tag.alert {
  background: #fef2f2;
  color: #dc2626;
  border: 1rpx solid #fecaca;
}
.tag.alert .tag-dot {
  background: #ef4444;
}

.patient-alert-banner {
  display: flex;
  align-items: center;
  gap: 8rpx;
  background: #FFF7E6;
  border: 1rpx solid #FFE58F;
  border-radius: 8rpx;
  padding: 10rpx 16rpx;
  margin-bottom: 16rpx;
  font-size: 24rpx;
}

.alert-arrow-svg {
  flex-shrink: 0;
}

.alert-title {
  font-weight: 600;
  color: #D48806;
  flex-shrink: 0;
}

.alert-desc {
  color: #FA5151;
  font-weight: 500;
  line-height: 1.4;
  flex: 1;
  word-break: break-all;
}

.nurse-line {
  display: flex;
  align-items: center;
  font-size: 26rpx;
  margin-bottom: 8rpx;
}

.nurse-label {
  color: #666666;
}

.nurse-val-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
}

.nurse-val {
  color: #2B6DE5;
  font-weight: 500;
}

.nurse-none {
  color: #FAAD14;
  font-weight: 500;
}

.assign-btn {
  margin-left: auto;
  font-size: 20rpx;
  padding: 0 14rpx;
  background: #fff7e6;
  color: #fa8c16;
  border: 1px solid #ffd591;
}

.diag-line {
  font-size: 26rpx;
  color: #595959;
  margin-bottom: 16rpx;
}

/* 一级护理附加状态标签 */
.care-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin: -4rpx 0 16rpx;
}
.care-tag {
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1;
  padding: 9rpx 16rpx;
  border-radius: 8rpx;
  border: 1rpx solid transparent;
}
.care-tag.ecg {
  background: #e8f1ff;
  border-color: #c7ddfa;
  color: #1677ff;
}
.care-tag.serious {
  background: #fff4e6;
  border-color: #ffd591;
  color: #d46b08;
}
.care-tag.critical {
  background: #fff1f0;
  border-color: #ffb3b3;
  color: #cf1322;
  font-weight: 700;
}

.io-summary-bar {
  display: flex;
  background: #fafafa;
  border-radius: 12rpx;
  padding: 16rpx 20rpx;
  margin-bottom: 20rpx;
  justify-content: space-between;
  align-items: center;
}

.io-col {
  display: flex;
  align-items: center;
  font-size: 26rpx;
}

.alert-red-text {
  color: #cf1322 !important;
  font-weight: bold;
}

.io-label { color: #666666; }
.io-val { font-weight: 600; }
.io-col.in .io-val { color: #07C160; }
.io-col.out .io-val { color: #D48806; }
.io-val.pos { color: #2B6DE5; }
.io-val.neg { color: #FA5151; }

.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 14rpx;
}

.quick-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  font-size: 25rpx;
  font-weight: 500;
  margin: 0;
  border-radius: 12rpx;
  min-height: 64rpx;
  line-height: 1;
  padding: 0 22rpx;
}

.quick-btn.more {
  background: #F5F7FA;
  color: #666666;
  border: 1rpx solid #E5E6EB;
}

.quick-btn.in {
  background: #E7F8EE;
  color: #07C160;
  border: 1rpx solid #B7EB8F;
}

.quick-btn.out {
  background: #FFF7E6;
  color: #D48806;
  border: 1rpx solid #FFE58F;
}

.quick-btn.infusion {
  background: #e6fffb;
  color: #13c2c2;
  border: 1px solid #13c2c2;
}

.quick-feature-bar {
  display: flex;
  gap: 12rpx;
  margin-top: 20rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid rgba(255, 255, 255, 0.22);
}

.feature-capsule {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  background: rgba(255, 255, 255, 0.14);
  border: 1rpx solid rgba(255, 255, 255, 0.22);
  border-radius: 16rpx;
  padding: 16rpx 6rpx;
  min-height: 128rpx;
  box-sizing: border-box;
}

.capsule-icon-wrap {
  width: 68rpx;
  height: 68rpx;
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.96);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4rpx 12rpx rgba(15, 43, 105, 0.14);
}

.feature-capsule.schedule,
.feature-capsule.sign,
.feature-capsule.handover {
  background: rgba(255, 255, 255, 0.16);
}

.capsule-badge {
  position: absolute;
  top: -8rpx;
  right: 2rpx;
  min-width: 34rpx;
  height: 34rpx;
  padding: 0 8rpx;
  border-radius: 17rpx;
  background: #ff4d4f;
  color: #ffffff;
  font-size: 21rpx;
  line-height: 34rpx;
  text-align: center;
  font-weight: 700;
  box-shadow: 0 2rpx 8rpx rgba(255, 77, 79, 0.4);
}

.feature-capsule.handover {
  background: rgba(255, 255, 255, 0.22);
}

.capsule-icon {
  font-size: 44rpx;
  line-height: 1;
  margin-right: 0;
}

.capsule-text {
  font-size: 24rpx;
  color: #ffffff;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
}

.quick-btn.view {
  background: #e6f4ff;
  color: #1677ff;
}

.quick-btn.discharge {
  background: #fff1f0;
  color: #ff4d4f;
  border: 1px solid #ffa39e;
}

.empty-tip {
  text-align: center;
  padding: 80rpx 0;
  color: #8c8c8c;
  font-size: 26rpx;
}

.empty-alert-box {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 60rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.empty-alert-icon {
  font-size: 64rpx;
  margin-bottom: 20rpx;
}

.empty-alert-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #237804;
  margin-bottom: 12rpx;
}

.empty-alert-desc {
  font-size: 24rpx;
  color: #595959;
  line-height: 1.5;
  text-align: center;
  margin-bottom: 30rpx;
}

.back-all-btn {
  background: #1677ff;
  border-radius: 30rpx;
  font-size: 24rpx;
  padding: 8rpx 32rpx;
}

/* 弹窗样式 */
.correction-banner {
  display: flex;
  align-items: center;
  background: #fff7e6;
  border: 1rpx solid #ffd591;
  border-radius: 12rpx;
  padding: 16rpx 20rpx;
  margin-top: 14rpx;
}

.correction-icon {
  font-size: 30rpx;
  margin-right: 10rpx;
}

.correction-text {
  flex: 1;
  font-size: 28rpx;
  color: #ad4e00;
  font-weight: 500;
}

.correction-action {
  font-size: 26rpx;
  color: #d46b08;
  font-weight: bold;
}

.correction-modal {
  width: 88%;
  max-height: 78vh;
  background: #ffffff;
  border-radius: 20rpx;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.cm-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 28rpx 20rpx;
  border-bottom: 1rpx solid #f2f4f7;
}

.cm-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #1f2329;
}

.cm-close {
  font-size: 32rpx;
  color: #8c8c8c;
  padding: 0 8rpx;
}

.cm-body {
  height: 62vh;
  padding: 10rpx 24rpx 24rpx;
}

.cm-item {
  border: 1rpx solid #eef0f4;
  border-radius: 14rpx;
  padding: 20rpx;
  margin-top: 18rpx;
  background: #fafbfc;
}

/* 症状上报：红边直接把人拽到这一条，和数据纠错明确分开 */
.cm-item.cm-sym {
  border-color: #ffccc7;
  background: #fff2f0;
}

.cm-sym-tag {
  font-size: 22rpx;
  color: #ffffff;
  background: #cf1322;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
  margin-right: 10rpx;
}

.cm-reason.strong {
  color: #cf1322;
  font-weight: bold;
}

.cm-line1 {
  display: flex;
  align-items: center;
  margin-bottom: 10rpx;
}

.cm-bed {
  background: #1677ff;
  color: #ffffff;
  font-size: 24rpx;
  font-weight: bold;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
  margin-right: 10rpx;
}

.cm-name {
  font-size: 30rpx;
  font-weight: bold;
  color: #1f2329;
  flex: 1;
}

.cm-time {
  font-size: 26rpx;
  color: #8c8c8c;
}

.cm-line2 {
  font-size: 28rpx;
  color: #1f2329;
  margin-bottom: 10rpx;
}

.cm-reason {
  font-size: 26rpx;
  color: #cf1322;
  background: #fff1f0;
  border-radius: 8rpx;
  padding: 10rpx 14rpx;
}

.cm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 16rpx;
  margin-top: 16rpx;
}

.cm-tip {
  font-size: 24rpx;
  color: #8c8c8c;
  line-height: 1.5;
  padding: 0 30rpx 16rpx;
}

.cm-look {
  font-size: 22rpx;
  color: #1677ff;
  text-align: right;
  margin-top: 10rpx;
}

.cm-btn {
  font-size: 28rpx;
  border-radius: 44rpx;
  height: 84rpx;
  line-height: 84rpx;
  padding: 0 24rpx;
  text-align: center;
  box-sizing: border-box;
}

.cm-btn.ghost {
  color: #cf1322;
  background: #fff1f0;
  border: 1rpx solid #ffccc7;
}

.cm-btn.primary {
  color: #ffffff;
  background: #1677ff;
  font-weight: bold;
}

.cm-empty {
  text-align: center;
  font-size: 28rpx;
  color: #bfbfbf;
  padding: 60rpx 0;
}

.modal-mask {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 99999;
}

.modal-content {
  background: #ffffff;
  width: 88%;
  border-radius: 20rpx;
  padding: 40rpx;
  max-height: 80vh;
  overflow-y: auto;
}

.modal-title {
  font-size: 32rpx;
  font-weight: bold;
  text-align: center;
  margin-bottom: 24rpx;
}

.form-desc {
  font-size: 26rpx;
  color: #8c8c8c;
  margin-bottom: 20rpx;
}

.nurse-picker-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  max-height: 380rpx;
  overflow-y: auto;
  margin-bottom: 30rpx;
}

.n-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border: 1px solid #e8e8e8;
  padding: 18rpx 24rpx;
  border-radius: 12rpx;
}

.n-item.active {
  border-color: #1677ff;
  background: #e6f4ff;
  color: #1677ff;
  font-weight: bold;
}

.form-item {
  margin-bottom: 24rpx;
}

.form-label {
  font-size: 26rpx;
  color: #595959;
  display: block;
  margin-bottom: 8rpx;
}

.form-input {
  height: 80rpx;
  min-height: 80rpx;
  line-height: 80rpx;
  padding: 0 20rpx;
  border: 1px solid #d9d9d9;
  border-radius: 8rpx;
  font-size: 28rpx;
  box-sizing: border-box;
}

.picker-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.arrow {
  font-size: 22rpx;
  color: #bfbfbf;
}

.modal-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 30rpx;
}

.m-btn {
  flex: 1;
  font-size: 28rpx;
}

/* 当班管辖床位状态条 */
.duty-bar-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #FFFFFF;
  border-radius: 16rpx;
  padding: 20rpx 24rpx;
  margin-top: 20rpx;
  border: 1rpx solid #E5E6EB;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.duty-bar-left {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin-right: 16rpx;
}

.duty-badge-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.duty-empty-row {
  display: flex;
  align-items: center;
  gap: 6rpx;
}

.duty-badge {
  font-size: 24rpx;
  color: #2B6DE5;
  font-weight: 600;
}

.duty-text {
  font-size: 26rpx;
  color: #1A1A1A;
  line-height: 1.4;
}

.duty-text.empty {
  color: #FAAD14;
  font-size: 24rpx;
}

.duty-num {
  color: #2B6DE5;
  font-weight: 700;
}

.duty-manage-btn {
  background: #2B6DE5;
  color: #FFFFFF;
  font-size: 24rpx;
  font-weight: 500;
  padding: 0 24rpx;
  height: 60rpx;
  line-height: 60rpx;
  border-radius: 999rpx;
  flex-shrink: 0;
}

/* 标签样式增强（对齐患者卡片视觉规范：圆点 + 柔和底色 + 加粗字体） */
.tag.duty {
  background: #ecfdf3;
  color: #15803d;
  border: 1rpx solid #d1fae5;
}
.tag.duty .tag-dot {
  background: #22c55e;
}

.tag.readonly {
  background: #f3f4f6;
  color: #6b7280;
  border: 1rpx solid #e5e7eb;
}
.tag.readonly .tag-dot {
  background: #9ca3af;
}

.tag.non-io {
  background: #f1f5f9;
  color: #475569;
  border: 1rpx solid #e2e8f0;
}
.tag.non-io .tag-dot {
  background: #94a3b8;
}

.text-danger {
  color: #cf1322;
}

.quick-btn.btn-disabled {
  background: #f5f5f5 !important;
  color: #bfbfbf !important;
  border: 1px solid #d9d9d9 !important;
}

.empty-nurse-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
}

.empty-nurse-text {
  color: #8c8c8c;
  font-size: 26rpx;
}

.empty-claim-btn {
  width: 320rpx;
}

/* ================= 选择管辖床位弹窗样式（统一系统清爽蓝色风格） ================= */
.pad-modal-mask {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(15, 23, 42, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 99999;
}

.pad-modal-window {
  background: #FFFFFF;
  width: 90%;
  max-width: 680rpx;
  border-radius: 20rpx;
  overflow: hidden;
  box-shadow: 0 12rpx 40rpx rgba(0, 0, 0, 0.16);
  display: flex;
  flex-direction: column;
}

.pad-modal-header {
  background: #2B6DE5;
  padding: 26rpx 28rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pad-header-left {
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.pad-modal-title {
  color: #FFFFFF;
  font-size: 32rpx;
  font-weight: 600;
}

.pad-selected-pill {
  font-size: 22rpx;
  color: #FFFFFF;
  background: rgba(255, 255, 255, 0.22);
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
}

.pad-close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56rpx;
  height: 56rpx;
}

.pad-notice-bar {
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
  background: #E8F0FE;
  border-bottom: 1rpx solid #DBEAFE;
  padding: 14rpx 24rpx;
}

.pad-notice-icon {
  flex-shrink: 0;
  margin-top: 2rpx;
}

.pad-notice-text {
  font-size: 23rpx;
  color: #2B6DE5;
  line-height: 1.45;
  flex: 1;
}

.pad-search-bar {
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 16rpx 20rpx;
  background: #FFFFFF;
  border-bottom: 1rpx solid #EBEDF0;
}

.pad-search-box {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10rpx;
  height: 68rpx;
  background: #F5F7FA;
  border: 1rpx solid #E5E6EB;
  border-radius: 12rpx;
  padding: 0 18rpx;
}

.pad-search-icon-svg {
  flex-shrink: 0;
}

.pad-search-input {
  flex: 1;
  min-width: 0;
  font-size: 25rpx;
  color: #1A1A1A;
}

.pad-search-ph {
  font-size: 24rpx;
  color: #999999;
}

.pad-search-clear {
  width: 34rpx;
  height: 34rpx;
  border-radius: 50%;
  background: #C9CDD4;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.pad-search-count {
  font-size: 23rpx;
  color: #666666;
  font-weight: 500;
  flex-shrink: 0;
}

.pad-bed-scroll {
  max-height: 500rpx;
  min-height: 260rpx;
  background: #f5f7fa;
}

.pad-pager-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
  padding: 12rpx 20rpx;
  background: #ffffff;
  border-top: 1rpx solid #eef2f6;
}

.pad-size-picker {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
  height: 46rpx;
  padding: 0 14rpx;
  border-radius: 23rpx;
  background: #f1f5f9;
  font-size: 21rpx;
  color: #475569;
  flex-shrink: 0;
}

.pad-size-hover {
  background: #e2e8f0;
}

.pad-size-num {
  font-weight: 700;
  color: #1677ff;
}

.pad-size-unit {
  font-weight: 500;
}

.pad-pager-info {
  font-size: 22rpx;
  color: #64748b;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.pad-pager-cur {
  font-weight: 700;
  color: #1e293b;
}

.pad-pager-actions {
  display: flex;
  align-items: center;
  gap: 10rpx;
  flex-shrink: 0;
}

.pad-pager-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 48rpx;
  line-height: 1;
  padding: 0 18rpx;
  font-size: 22rpx;
  font-weight: 600;
  color: #1677ff;
  background: #eff6ff;
  border: 1rpx solid #bfdbfe;
  border-radius: 24rpx;
  box-sizing: border-box;
  white-space: nowrap;
}

.pad-pager-btn.disabled {
  color: #cbd5e1;
  background: #f8fafc;
  border-color: #e2e8f0;
}

.pad-bed-list-inner {
  padding: 16rpx 20rpx;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.pad-bed-item {
  display: flex;
  align-items: center;
  background: #FFFFFF;
  border: 1rpx solid #E5E6EB;
  border-radius: 12rpx;
  padding: 18rpx 20rpx;
  transition: all 0.15s ease;
}

.pad-bed-item:active {
  background: #F5F7FA;
}

.pad-bed-item.pad-item-checked {
  background: #E8F0FE;
  border-color: #2B6DE5;
}

.pad-bed-badge {
  min-width: 92rpx;
  padding: 8rpx 14rpx;
  border-radius: 8rpx;
  background: #E8F0FE;
  color: #2B6DE5;
  font-size: 26rpx;
  font-weight: 600;
  text-align: center;
  margin-right: 18rpx;
  white-space: nowrap;
  flex-shrink: 0;
}

.pad-bed-item.pad-item-checked .pad-bed-badge {
  background: #2B6DE5;
  color: #FFFFFF;
}

.pad-bed-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.pad-bed-line1 {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.pad-patient-chip {
  font-size: 28rpx;
  font-weight: 600;
  color: #1A1A1A;
}

.pad-patient-chip.chip-empty {
  color: #999999;
  font-weight: 400;
}

.pad-other-nurse {
  font-size: 22rpx;
  color: #2B6DE5;
}

.pad-checkbox-col {
  padding-left: 16rpx;
  flex-shrink: 0;
}

.pad-checkbox-square {
  width: 40rpx;
  height: 40rpx;
  border: 2rpx solid #C9CDD4;
  background: #FFFFFF;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pad-checkbox-square.checked {
  background: #2B6DE5;
  border-color: #2B6DE5;
}

.pad-checkbox-square.pad-small-check {
  width: 36rpx;
  height: 36rpx;
}

.pad-check-v {
  color: #ffffff;
  font-size: 26rpx;
  font-weight: bold;
  line-height: 1;
}

.pad-empty-box {
  padding: 60rpx 0;
  text-align: center;
  color: #9ca3af;
  font-size: 26rpx;
}

/* 弹窗底部栏 */
.pad-modal-footer {
  background: #ffffff;
  padding: 20rpx 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1rpx solid #eef2f6;
}

.pad-select-all-box {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.pad-select-all-text {
  font-size: 26rpx;
  color: #374151;
  font-weight: 500;
}

.pad-footer-actions {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.pad-btn {
  margin: 0;
  height: 70rpx;
  line-height: 70rpx;
  font-size: 26rpx;
  font-weight: 500;
  border-radius: 35rpx;
  min-width: 140rpx;
  padding: 0 28rpx;
}

.pad-btn::after {
  border: none;
}

.pad-confirm-btn {
  background: linear-gradient(135deg, #1677ff, #3b82f6);
  color: #ffffff;
}

.pad-confirm-btn:active {
  opacity: 0.88;
}

.pad-exit-btn {
  background: #f3f4f6;
  color: #4b5563;
}

.pad-exit-btn:active {
  background: #e5e7eb;
}

/* 切换病房弹窗样式 */
.ward-modal-box {
  background: #ffffff;
  width: 86%;
  max-width: 620rpx;
  border-radius: 20rpx;
  padding: 30rpx;
  max-height: 75vh;
  display: flex;
  flex-direction: column;
}

.ward-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 20rpx;
  border-bottom: 1px solid #f0f0f0;
}

.ward-modal-title {
  font-size: 30rpx;
  font-weight: bold;
  color: #111827;
}

.ward-modal-close {
  font-size: 36rpx;
  color: #8c8c8c;
  padding: 0 10rpx;
}

.ward-modal-scroll {
  max-height: 55vh;
  margin-top: 14rpx;
}

.ward-select-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 16rpx;
  border-bottom: 1px solid #f5f5f5;
  border-radius: 8rpx;
}

.ward-select-item:active {
  background: #f0f7ff;
}

.ward-select-item.active {
  background: #e6f4ff;
}

.w-item-left {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.w-name {
  font-size: 28rpx;
  color: #262626;
  font-weight: 500;
}

.ward-select-item.active .w-name {
  color: #1677ff;
  font-weight: bold;
}

.w-dept {
  font-size: 24rpx;
  color: #8c8c8c;
}

.w-check {
  font-size: 30rpx;
  color: #1677ff;
  font-weight: bold;
}

/* 快捷录入病患按钮 */
.duty-bar-btns {
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex-shrink: 0;
}

.duty-add-patient-btn {
  background: #52c41a;
  color: #ffffff;
  font-size: 24rpx;
  padding: 0 18rpx;
  height: 60rpx;
  line-height: 60rpx;
  border-radius: 30rpx;
}

.section-quick-add-btn {
  background: #52c41a;
  color: #ffffff;
  font-size: 22rpx;
  padding: 0 16rpx;
  height: 52rpx;
  line-height: 52rpx;
  border-radius: 26rpx;
}

/* 录入住院病患档案弹窗 */
.patient-modal-box {
  width: 90vw;
  max-width: 680rpx;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 32rpx;
  box-sizing: border-box;
  box-shadow: 0 12rpx 36rpx rgba(0, 0, 0, 0.2);
}

.patient-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 20rpx;
  border-bottom: 1px solid #f0f0f0;
}

.patient-modal-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #1f2937;
}

.patient-modal-close {
  font-size: 36rpx;
  color: #9ca3af;
  padding: 0 10rpx;
}

.patient-modal-scroll {
  max-height: 68vh;
  margin-top: 20rpx;
  padding-right: 6rpx;
}

.form-row-2 {
  display: flex;
  align-items: flex-start;
}

.form-group {
  display: flex;
  flex-direction: column;
}

.flex-1 {
  flex: 1;
}

.ml-16 {
  margin-left: 16rpx;
}

.mt-16 {
  margin-top: 20rpx;
}

.form-label {
  font-size: 26rpx;
  color: #374151;
  font-weight: 500;
  margin-bottom: 10rpx;
}

.form-label.required {
  color: #1f2937;
}

.gender-radio-group {
  display: flex;
  gap: 16rpx;
}

.gender-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  height: 72rpx;
  border: 1px solid #d9d9d9;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: #4b5563;
  background: #f9fafb;
}

.gender-btn.active {
  border-color: #1677ff;
  color: #1677ff;
  background: #e6f4ff;
  font-weight: bold;
}

.radio-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: #d1d5db;
}

.gender-btn.active .radio-dot {
  background: #1677ff;
}

.age-stepper {
  display: flex;
  align-items: center;
  height: 72rpx;
  border: 1px solid #d9d9d9;
  border-radius: 12rpx;
  overflow: hidden;
}

.step-btn {
  width: 60rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f3f4f6;
  font-size: 32rpx;
  color: #4b5563;
  font-weight: bold;
}

.age-input {
  flex: 1;
  height: 72rpx;
  text-align: center;
  font-size: 28rpx;
  color: #1f2937;
}

.form-picker-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 72rpx;
  padding: 0 18rpx;
  border: 1px solid #d9d9d9;
  border-radius: 12rpx;
  background: #ffffff;
  font-size: 26rpx;
  color: #1f2937;
}

.picker-arrow {
  font-size: 20rpx;
  color: #9ca3af;
  margin-left: 8rpx;
}

.placeholder-color {
  color: #9ca3af;
}

.ellipsis-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.switch-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  height: 72rpx;
}

.switch-label-text {
  font-size: 24rpx;
  color: #9ca3af;
}

.switch-label-text.active {
  color: #1677ff;
  font-weight: bold;
}

.tubes-checkbox-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.tube-chip {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 10rpx 18rpx;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 10rpx;
}

.tube-chip.active {
  background: #e6f4ff;
  border-color: #91caff;
}

.chip-checkbox {
  width: 24rpx;
  height: 24rpx;
  line-height: 24rpx;
  border-radius: 4rpx;
  font-size: 20rpx;
  text-align: center;
  color: #1677ff;
  font-weight: bold;
}

.chip-text {
  font-size: 24rpx;
  color: #4b5563;
}

.tube-chip.active .chip-text {
  color: #1677ff;
  font-weight: 500;
}

.form-textarea {
  width: 100%;
  height: 120rpx;
  padding: 16rpx;
  box-sizing: border-box;
  border: 1px solid #d9d9d9;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: #1f2937;
}

.patient-modal-footer {
  display: flex;
  gap: 20rpx;
  margin-top: 24rpx;
  padding-top: 20rpx;
  border-top: 1px solid #f0f0f0;
}

.p-btn {
  flex: 1;
  height: 76rpx;
  line-height: 76rpx;
  border-radius: 14rpx;
  font-size: 28rpx;
  font-weight: 500;
}

.p-btn.cancel {
  background: #f3f4f6;
  color: #4b5563;
}

.p-btn.confirm {
  background: #1677ff;
  color: #ffffff;
}

/* 游客浏览态样式 */
.guest-home {
  padding: 24rpx 24rpx 140rpx;
}

.guest-hero {
  background: linear-gradient(135deg, #1677ff 0%, #0958d9 100%);
  border-radius: 24rpx;
  padding: 36rpx 32rpx;
  color: #ffffff;
  margin-bottom: 24rpx;
  box-shadow: 0 10rpx 28rpx rgba(22, 119, 255, 0.22);
}

.guest-hero-top {
  display: flex;
  align-items: center;
  margin-bottom: 28rpx;
}

.guest-logo {
  width: 92rpx;
  height: 92rpx;
  border-radius: 22rpx;
  background: rgba(255, 255, 255, 0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48rpx;
  margin-right: 22rpx;
  flex-shrink: 0;
}

.guest-hero-info {
  display: flex;
  flex-direction: column;
}

.guest-title {
  font-size: 38rpx;
  font-weight: 700;
  color: #ffffff;
  margin-bottom: 8rpx;
}

.guest-subtitle {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.88);
  line-height: 1.4;
}

.guest-action-row {
  display: flex;
  gap: 18rpx;
}

.guest-login-btn {
  flex: 1.3;
  height: 78rpx;
  line-height: 78rpx;
  background: #ffffff;
  color: #1677ff;
  font-size: 28rpx;
  font-weight: 600;
  border-radius: 40rpx;
  margin: 0;
}

.guest-guide-btn {
  flex: 1;
  height: 78rpx;
  line-height: 78rpx;
  background: rgba(255, 255, 255, 0.18);
  color: #ffffff;
  font-size: 26rpx;
  border-radius: 40rpx;
  margin: 0;
}

.guest-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 28rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(15, 23, 42, 0.04);
}

.guest-card-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #1f2329;
  margin-bottom: 20rpx;
}

.guest-feature-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 18rpx;
}

.guest-feature-item {
  background: #f7f9fc;
  border-radius: 16rpx;
  padding: 22rpx 18rpx;
  display: flex;
  flex-direction: column;
}

.gf-icon {
  font-size: 36rpx;
  margin-bottom: 10rpx;
}

.gf-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #1f2329;
  margin-bottom: 6rpx;
}

.gf-desc {
  font-size: 22rpx;
  color: #6b7280;
  line-height: 1.4;
}

.guest-ref-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.guest-ref-item {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 16rpx 18rpx;
  background: #f9fafb;
  border-radius: 12rpx;
}

.ref-tag {
  align-self: flex-start;
  font-size: 22rpx;
  font-weight: 600;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
}

.ref-tag.ok {
  background: #e6f7ed;
  color: #0f7b3e;
}

.ref-tag.warn {
  background: #fff7e6;
  color: #d46b08;
}

.ref-tag.danger {
  background: #fff1f0;
  color: #cf1322;
}

.ref-tag.info {
  background: #e6f4ff;
  color: #0958d9;
}

.ref-val {
  font-size: 25rpx;
  color: #374151;
  line-height: 1.45;
}

.transfer-confirm-banner {
  margin: 20rpx 0 0;
  background: #FFF7E6;
  border: 1rpx solid #FFE58F;
  border-radius: 16rpx;
  padding: 20rpx 22rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.tcb-header {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  margin-bottom: 12rpx;
}

.tcb-badge-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.tcb-badge {
  font-size: 26rpx;
  font-weight: 600;
  color: #D48806;
}

.tcb-hint {
  font-size: 22rpx;
  color: #999999;
}

.tcb-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 18rpx;
  border-radius: 12rpx;
  background: #FFFFFF;
  border: 1rpx solid #FFE58F;
  margin-top: 10rpx;
}

.tcb-item.highlight-me {
  border-color: #FAAD14;
  background: #FFFBE6;
}

.tcb-item-main {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  flex: 1;
  min-width: 0;
}

.tcb-patient {
  font-size: 26rpx;
  font-weight: 600;
  color: #1A1A1A;
}

.tcb-sub {
  font-size: 22rpx;
  color: #666666;
}

.tcb-action-btn {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
  font-size: 23rpx;
  font-weight: 600;
  color: #FFFFFF;
  background: #FAAD14;
  padding: 8rpx 18rpx;
  border-radius: 999rpx;
  flex-shrink: 0;
  margin-left: 12rpx;
}

.tcb-wait-tag {
  font-size: 21rpx;
  color: #94a3b8;
  flex-shrink: 0;
  margin-left: 12rpx;
}

.tag.transfer-in {
  background: #f3e8ff;
  color: #7e22ce;
}

.tag.emergency {
  background: #fee2e2;
  color: #b91c1c;
}

.tag.transferred-out {
  background: #fff7ed;
  color: #c2410c;
  border: 1rpx solid #fed7aa;
}

.tag.discharged-tag {
  background: #f1f5f9;
  color: #475569;
}

.source-ward-line {
  display: flex;
  align-items: center;
  font-size: 23rpx;
  margin-top: 6rpx;
  padding: 6rpx 12rpx;
  background: #faf5ff;
  border-radius: 8rpx;
  color: #6b21a8;
}

.sw-label {
  color: #7e22ce;
  font-weight: 600;
}

.discharged-card {
  opacity: 0.92;
  background: #fafbfc;
}

.discharged-bed {
  background: #e2e8f0;
  color: #475569;
}

.discharged-time-txt {
  margin-left: auto;
  font-size: 21rpx;
  color: #64748b;
}

.discharged-lock-tip {
  margin-top: 12rpx;
  padding-top: 10rpx;
  border-top: 1rpx dashed #EBEDF0;
  font-size: 22rpx;
  color: #999999;
  display: flex;
  align-items: center;
  gap: 6rpx;
}

.empty-icon-circle {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  background: #E8F0FE;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16rpx;
}

.empty-icon-circle--success {
  background: #E7F8EE;
}

.ward-modal-title-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.gf-icon-box {
  width: 68rpx;
  height: 68rpx;
  border-radius: 14rpx;
  background: #E8F0FE;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12rpx;
}

.gf-icon-box--warn {
  background: #FFF7E6;
}
</style>
