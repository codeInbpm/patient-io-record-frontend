import { createSSRApp } from 'vue'
import * as Pinia from 'pinia'
import App from './App.vue'

export function createApp() {
  const app = createSSRApp(App)
  const pinia = Pinia.createPinia()
  app.use(pinia)

  // 全局开启微信小程序「转发给好友」与「分享到朋友圈」
  app.mixin({
    onShareAppMessage() {
      return {
        title: '夜婷护记 - 住院病患液体平衡监测与24h出入量记录',
        path: '/pages/index/index'
      }
    },
    onShareTimeline() {
      return {
        title: '夜婷护记 - 住院病患液体平衡监测与24h出入量记录'
      }
    }
  })

  return {
    app,
    Pinia
  }
}
