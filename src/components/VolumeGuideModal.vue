<template>
  <view class="vg-mask" v-if="visible" @tap="close">
    <view class="vg-sheet" @tap.stop>
      <view class="vg-head">
        <view>
          <text class="vg-title">{{ sheetTitle }}</text>
          <text class="vg-sub">{{ sheetSub }}</text>
        </view>
        <text class="vg-close" @tap="close">✕</text>
      </view>

      <!-- 患者端：按 喝水 / 吃饭 / 排尿 严格隔离的纯 CSS 可视化容器水位图 -->
      <scroll-view scroll-y class="vg-body" v-if="mode !== 'nurse'">
        <view class="vg-grid">
          <view
            class="vg-card"
            v-for="item in currentContainerItems"
            :key="item.id"
            @tap="pickItem(item)"
          >
            <!-- 图形区 -->
            <view class="vg-visual">
              <!-- 纸杯 -->
              <view v-if="item.shape === 'papercup'" class="shape-papercup">
                <view class="water-fill blue" :style="{ height: item.fillPct + '%' }"></view>
                <view class="water-line"></view>
              </view>
              <!-- 马克杯 -->
              <view v-else-if="item.shape === 'mug'" class="shape-mug-wrap">
                <view class="shape-mug">
                  <view class="water-fill blue" :style="{ height: item.fillPct + '%' }"></view>
                </view>
                <view class="mug-handle"></view>
              </view>
              <!-- 矿泉水瓶 -->
              <view v-else-if="item.shape === 'bottle'" class="shape-bottle-wrap">
                <view class="bottle-cap"></view>
                <view class="bottle-neck"></view>
                <view class="shape-bottle">
                  <view class="water-fill cyan" :style="{ height: item.fillPct + '%' }"></view>
                </view>
              </view>
              <!-- 饭碗 -->
              <view v-else-if="item.shape === 'bowl'" class="shape-bowl-wrap">
                <view class="shape-bowl">
                  <view class="water-fill amber" :style="{ height: item.fillPct + '%' }"></view>
                </view>
                <view class="bowl-base"></view>
              </view>
              <!-- 刻度量杯/尿壶（仅排尿模式可见） -->
              <view v-else-if="item.shape === 'beaker'" class="shape-beaker">
                <view class="water-fill" :class="item.color || 'teal'" :style="{ height: (item.fillPct || 60) + '%' }"></view>
                <view class="beaker-ticks">
                  <view class="tick"></view>
                  <view class="tick short"></view>
                  <view class="tick"></view>
                  <view class="tick short"></view>
                </view>
              </view>
              <!-- 保温杯 / 大水杯 -->
              <view v-else-if="item.shape === 'thermos'" class="shape-thermos-wrap">
                <view class="thermos-cap"></view>
                <view class="shape-thermos">
                  <view class="water-fill blue" :style="{ height: item.fillPct + '%' }"></view>
                </view>
              </view>
            </view>

            <!-- 文字与醒目容量 -->
            <text class="vg-name">{{ item.name }}</text>
            <text class="vg-desc">{{ item.desc }}</text>
            <view class="vg-ml-pill" :class="{ manual: !item.ml }">
              {{ item.ml ? `约 ${item.ml} ml` : '看刻度手动填' }}
            </view>
          </view>
        </view>
      </scroll-view>

      <!-- 护士端：食物含水量可视化比例条 -->
      <scroll-view scroll-y class="vg-body" v-else>
        <view class="nurse-list">
          <view
            class="nurse-row"
            v-for="f in foodItems"
            :key="f.name"
            @tap="pickItem(f)"
          >
            <view class="nr-top">
              <text class="nr-name">{{ f.icon }} {{ f.name }}</text>
              <text class="nr-ml">约 {{ f.ml }} ml</text>
            </view>
            <view class="nr-bar-track">
              <view class="nr-bar-fill" :style="{ width: f.waterPct + '%' }"></view>
            </view>
            <view class="nr-meta">
              <text class="nr-desc">{{ f.desc }}</text>
              <text class="nr-pct">含水约 {{ f.waterPct }}%</text>
            </view>
          </view>
        </view>
      </scroll-view>

      <view class="vg-foot">
        <button class="vg-ok-btn" @tap="close">我知道了</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  mode: { type: String, default: 'patient' }, // 'patient' | 'nurse'
  category: { type: String, default: 'water' } // 'water' | 'meal' | 'urine'
})

const emit = defineEmits(['update:visible', 'select'])

// 严格按场景隔离：喝水只看水杯/水瓶，吃饭只看饭碗，排尿只看尿壶/量杯
const CATEGORY_ITEMS = {
  water: [
    { id: 'papercup', shape: 'papercup', name: '一次性纸杯', desc: '装八分满', fillPct: 76, ml: 180 },
    { id: 'mug', shape: 'mug', name: '家用马克杯', desc: '一杯水 / 牛奶', fillPct: 80, ml: 200 },
    { id: 'half_bottle', shape: 'bottle', name: '矿泉水半瓶', desc: '普通500ml瓶一半', fillPct: 50, ml: 250 },
    { id: 'thermos', shape: 'thermos', name: '常见保温杯', desc: '装满一杯', fillPct: 82, ml: 300 },
    { id: 'full_bottle', shape: 'bottle', name: '矿泉水一整瓶', desc: '喝完一整瓶', fillPct: 92, ml: 500 }
  ],
  meal: [
    { id: 'half_bowl', shape: 'bowl', name: '小半碗粥 / 汤', desc: '吃了一半左右', fillPct: 45, ml: 100 },
    { id: 'one_bowl', shape: 'bowl', name: '普通陶瓷饭碗', desc: '一碗稀粥或汤', fillPct: 78, ml: 200 },
    { id: 'big_bowl', shape: 'bowl', name: '大碗汤面 / 馄饨', desc: '带汤一大碗', fillPct: 90, ml: 300 },
    { id: 'two_bowls', shape: 'bowl', name: '两碗粥 / 汤', desc: '一共吃了两碗', fillPct: 96, ml: 400 }
  ],
  urine: [
    { id: 'urine_s', shape: 'beaker', color: 'amber', name: '少量排尿', desc: '量杯/尿壶底部', fillPct: 22, ml: 100 },
    { id: 'urine_m', shape: 'beaker', color: 'amber', name: '正常一次排尿', desc: '约 200ml 刻度线', fillPct: 48, ml: 200 },
    { id: 'urine_l', shape: 'beaker', color: 'amber', name: '较多一次排尿', desc: '接近半壶位置', fillPct: 80, ml: 400 },
    { id: 'urine_manual', shape: 'beaker', color: 'teal', name: '医院尿壶 / 量杯', desc: '直接看杯身刻度', fillPct: 60, ml: 0 }
  ]
}

const currentContainerItems = computed(() => {
  return CATEGORY_ITEMS[props.category] || CATEGORY_ITEMS.water
})

const sheetTitle = computed(() => {
  if (props.mode === 'nurse') return '常见食物含水量对照'
  if (props.category === 'meal') return '常见餐具容量对照'
  if (props.category === 'urine') return '排尿量刻度对照'
  return '常见喝水杯子容量对照'
})

const sheetSub = computed(() => {
  if (props.mode === 'nurse') return '临床口服饮食含水折算参考，点击可直接填入估算量'
  if (props.category === 'meal') return '点一下像您用的碗，自动帮您填好毫升数'
  if (props.category === 'urine') return '请对照医院量杯或尿壶刻度点选，更准确'
  return '点一下像您手里那样的杯子，自动帮您填好毫升数'
})

const foodItems = [
  { icon: '🥣', name: '稀粥 / 米汤（一碗 200g）', desc: '按 85%~90% 含水量折算', waterPct: 90, ml: 180 },
  { icon: '🍜', name: '汤面 / 馄饨（一碗）', desc: '含汤汁按 75%~80% 折算', waterPct: 78, ml: 180 },
  { icon: '🥛', name: '牛奶 / 豆浆（一盒 250ml）', desc: '液态乳制品含水量约 90%', waterPct: 90, ml: 225 },
  { icon: '🍚', name: '米饭（一碗 150g）', desc: '熟米饭含水量约 65%', waterPct: 65, ml: 100 },
  { icon: '🍎', name: '苹果 / 梨 / 西瓜（100g）', desc: '新鲜水果含水量约 85%', waterPct: 85, ml: 85 }
]

function close() {
  emit('update:visible', false)
}

function pickItem(item) {
  emit('select', item)
  close()
}
</script>

<style scoped>
.vg-mask {
  position: fixed;
  left: 0; right: 0; top: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 1300;
  display: flex;
  align-items: flex-end;
}
.vg-sheet {
  width: 100%;
  max-height: 84vh;
  background: #ffffff;
  border-radius: 28rpx 28rpx 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding-bottom: env(safe-area-inset-bottom);
}
.vg-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 28rpx 30rpx 20rpx;
  border-bottom: 1rpx solid #f0f2f5;
}
.vg-title {
  display: block;
  font-size: 34rpx;
  font-weight: bold;
  color: #1f2329;
}
.vg-sub {
  display: block;
  font-size: 24rpx;
  color: #8c8c8c;
  margin-top: 6rpx;
}
.vg-close {
  font-size: 34rpx;
  color: #8c8c8c;
  padding: 4rpx 10rpx;
}
.vg-body {
  max-height: 60vh;
  padding: 24rpx 24rpx 12rpx;
  box-sizing: border-box;
}

/* 患者端 2 列容器图解卡片 */
.vg-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 20rpx;
}
.vg-card {
  width: 47.5%;
  background: #f8fafd;
  border: 2rpx solid #e6eef8;
  border-radius: 20rpx;
  padding: 22rpx 16rpx 18rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.vg-card:active {
  background: #e6f4ff;
  border-color: #1677ff;
}
.vg-visual {
  height: 112rpx;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  margin-bottom: 14rpx;
}

/* 水位通用填充 */
.water-fill {
  position: absolute;
  left: 0; right: 0; bottom: 0;
  transition: height 0.2s;
}
.water-fill.blue { background: linear-gradient(180deg, #69b1ff 0%, #1677ff 100%); }
.water-fill.cyan { background: linear-gradient(180deg, #5cdbd3 0%, #13c2c2 100%); }
.water-fill.amber { background: linear-gradient(180deg, #ffd666 0%, #fa8c16 100%); }
.water-fill.teal { background: linear-gradient(180deg, #95de64 0%, #389e0d 100%); }

/* 1. 一次性纸杯 */
.shape-papercup {
  position: relative;
  width: 66rpx;
  height: 86rpx;
  border: 4rpx solid #4a607a;
  border-top-width: 6rpx;
  border-radius: 6rpx 6rpx 14rpx 14rpx;
  background: #ffffff;
  overflow: hidden;
}
.water-line {
  position: absolute;
  left: 0; right: 0;
  top: 24%;
  border-top: 2rpx dashed rgba(255, 255, 255, 0.85);
}

/* 2. 马克杯 */
.shape-mug-wrap {
  display: flex;
  align-items: center;
}
.shape-mug {
  position: relative;
  width: 72rpx;
  height: 84rpx;
  border: 4rpx solid #4a607a;
  border-radius: 8rpx 8rpx 16rpx 16rpx;
  background: #ffffff;
  overflow: hidden;
}
.mug-handle {
  width: 22rpx;
  height: 44rpx;
  border: 4rpx solid #4a607a;
  border-left: none;
  border-radius: 0 18rpx 18rpx 0;
  margin-left: -2rpx;
}

/* 3. 矿泉水瓶 */
.shape-bottle-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.bottle-cap {
  width: 24rpx;
  height: 10rpx;
  background: #1677ff;
  border-radius: 4rpx 4rpx 0 0;
}
.bottle-neck {
  width: 20rpx;
  height: 12rpx;
  border-left: 4rpx solid #4a607a;
  border-right: 4rpx solid #4a607a;
  background: #ffffff;
}
.shape-bottle {
  position: relative;
  width: 56rpx;
  height: 82rpx;
  border: 4rpx solid #4a607a;
  border-radius: 16rpx 16rpx 10rpx 10rpx;
  background: #ffffff;
  overflow: hidden;
}

/* 4. 陶瓷饭碗 */
.shape-bowl-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.shape-bowl {
  position: relative;
  width: 104rpx;
  height: 58rpx;
  border: 4rpx solid #4a607a;
  border-radius: 8rpx 8rpx 52rpx 52rpx;
  background: #ffffff;
  overflow: hidden;
}
.bowl-base {
  width: 48rpx;
  height: 8rpx;
  background: #4a607a;
  border-radius: 0 0 6rpx 6rpx;
}

/* 5. 医院量杯 */
.shape-beaker {
  position: relative;
  width: 72rpx;
  height: 92rpx;
  border: 4rpx solid #4a607a;
  border-radius: 6rpx 6rpx 12rpx 12rpx;
  background: #ffffff;
  overflow: hidden;
}
.beaker-ticks {
  position: absolute;
  right: 6rpx;
  top: 14rpx;
  bottom: 14rpx;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-end;
}
.tick {
  width: 22rpx;
  height: 3rpx;
  background: #262626;
}
.tick.short {
  width: 12rpx;
}

/* 6. 保温杯 */
.shape-thermos-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.thermos-cap {
  width: 44rpx;
  height: 14rpx;
  background: #4a607a;
  border-radius: 6rpx 6rpx 0 0;
}
.shape-thermos {
  position: relative;
  width: 54rpx;
  height: 86rpx;
  border: 4rpx solid #4a607a;
  border-radius: 8rpx 8rpx 12rpx 12rpx;
  background: #ffffff;
  overflow: hidden;
}

.vg-name {
  font-size: 28rpx;
  font-weight: bold;
  color: #1f2329;
  text-align: center;
}
.vg-desc {
  font-size: 22rpx;
  color: #8c8c8c;
  margin-top: 4rpx;
  text-align: center;
}
.vg-ml-pill {
  margin-top: 12rpx;
  padding: 6rpx 22rpx;
  border-radius: 24rpx;
  background: #e6f4ff;
  color: #0958d9;
  font-size: 26rpx;
  font-weight: bold;
}
.vg-ml-pill.manual {
  background: #f6ffed;
  color: #389e0d;
}

/* 护士端：食物含水量条 */
.nurse-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}
.nurse-row {
  background: #f8fafd;
  border: 1rpx solid #e6eef8;
  border-radius: 16rpx;
  padding: 20rpx 22rpx;
}
.nr-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}
.nr-name { font-size: 28rpx; font-weight: bold; color: #1f2329; }
.nr-ml { font-size: 28rpx; font-weight: bold; color: #1677ff; }
.nr-bar-track {
  height: 14rpx;
  background: #e6eef8;
  border-radius: 8rpx;
  overflow: hidden;
  margin-bottom: 10rpx;
}
.nr-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #69b1ff 0%, #1677ff 100%);
  border-radius: 8rpx;
}
.nr-meta {
  display: flex;
  justify-content: space-between;
  font-size: 22rpx;
  color: #8c8c8c;
}
.nr-pct { color: #0958d9; font-weight: 500; }

.vg-foot {
  padding: 18rpx 28rpx 24rpx;
  border-top: 1rpx solid #f0f2f5;
}
.vg-ok-btn {
  width: 100%;
  height: 84rpx;
  line-height: 84rpx;
  background: #1677ff;
  color: #ffffff;
  border-radius: 42rpx;
  font-size: 30rpx;
  font-weight: bold;
  margin: 0;
}
</style>
