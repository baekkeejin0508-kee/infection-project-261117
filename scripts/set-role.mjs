import { cert, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

const [uid, role] = process.argv.slice(2)
if (!uid || !['student', 'teacher', 'remove'].includes(role)) {
  console.error('사용법: node --env-file=.env.local scripts/set-role.mjs <Firebase UID> <student|teacher|remove>')
  process.exit(1)
}
if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  console.error('.env.local에 서버용 FIREBASE_SERVICE_ACCOUNT_JSON을 설정해 주세요.')
  process.exit(1)
}
try {
  initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)) })
  const auth = getAuth()
  const user = await auth.getUser(uid)
  const claims = { ...user.customClaims }
  if (role === 'remove') delete claims.tutorRole
  else claims.tutorRole = role
  await auth.setCustomUserClaims(uid, claims)
  await auth.revokeRefreshTokens(uid)
  console.log('권한을 변경했습니다. 해당 사용자는 로그아웃 후 다시 로그인해야 합니다.')
} catch {
  console.error('권한 변경에 실패했습니다. UID와 서비스 계정 설정을 확인하세요.')
  process.exitCode = 1
}
