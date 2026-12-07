import type { NextConfig } from 'next'

// cacheComponents는 끈다. 켜 두면 화면을 오갈 때 이전 화면의 상태(지난 result 문구 등)가
// 그대로 살아 있고, 쿠키를 읽는 화면도 요청마다 새로 그린다는 설계(DESIGN 5.1절)와 어긋난다.
const nextConfig: NextConfig = {
  cacheComponents: false,
}

export default nextConfig
