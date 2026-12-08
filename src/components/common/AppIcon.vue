<template>
  <view
    class="app-icon"
    :class="[`app-icon--${name}`, { 'app-icon--rich': isRich }]"
    :style="iconStyle"
  ></view>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  /** 图标名称，对应 src/assets/icons/<name>.svg（以 rich- 开头为双色/渐变图案） */
  name: {
    type: String,
    required: true
  },
  /** 图标尺寸（单位 rpx），默认 36 */
  size: {
    type: [Number, String],
    default: 36
  },
  /** 图标颜色，仅对单色线性图标有效 */
  color: {
    type: String,
    default: ''
  }
})

const isRich = computed(() => props.name.startsWith('rich-'))

const iconStyle = computed(() => {
  const s = `${props.size}rpx`
  const style = {
    width: s,
    height: s
  }
  if (props.color && !isRich.value) {
    style.backgroundColor = props.color
  }
  return style
})
</script>
