import { auth, googleProvider, firebaseConfigured, isAdminUid } from './firebaseConfig.js'
import { onAuthStateChanged, signInWithCustomToken, signInWithPopup, signOut } from 'firebase/auth'

let currentUser = null
let role = ''
let classCode = false
let generation = 0

export { firebaseConfigured }

export function watchSession(listener) {
  if (!auth) {
    listener(null, '')
    return () => {}
  }

  return onAuthStateChanged(auth, async (user) => {
    const currentGeneration = ++generation
    currentUser = user
    role = ''
    classCode = false
    let nextRole = ''
    let nextClassCode = false

    if (user) {
      try {
        const { claims } = await user.getIdTokenResult()
        if (claims.tutorRole === 'student' || claims.tutorRole === 'teacher') {
          nextRole = claims.tutorRole
        } else if (isAdminUid(user.uid)) {
          nextRole = 'teacher'
        }
        nextClassCode = nextRole === 'student'
          && claims.firebase?.sign_in_provider === 'custom'
          && /^(hq-code|hq-student):/.test(user.uid)
      } catch {
        if (isAdminUid(user.uid)) nextRole = 'teacher'
      }
    }

    if (currentGeneration !== generation) return
    role = nextRole
    classCode = nextClassCode
    listener(currentUser, role)
  })
}

export const session = () => ({
  user: currentUser,
  role,
  classCode,
  isAdmin: Boolean(currentUser && (role === 'teacher' || isAdminUid(currentUser.uid))),
})

export async function login() {
  if (!auth) {
    throw new Error('Firebase 설정 전입니다. .env 또는 .env.local 설정을 확인해 주세요.')
  }
  await signInWithPopup(auth, googleProvider)
}

export async function logout() {
  if (auth) {
    await signOut(auth)
  }
}

export async function loginWithClassCode(code) {
  if (!auth) {
    throw new Error('Firebase 로그인이 연결되지 않았습니다.')
  }
  const { token } = await requestJson('class-login', { method: 'POST', body: { code } })
  if (typeof token !== 'string') {
    throw new Error('접속코드 로그인을 완료하지 못했습니다.')
  }
  await signInWithCustomToken(auth, token)
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const user = currentUser
  if (!user) throw new Error('로그인 후 이용할 수 있습니다.')
  const token = await user.getIdToken()
  if (currentUser?.uid !== user.uid) {
    throw new Error('로그인 계정이 바뀌었습니다. 다시 시도해 주세요.')
  }
  return requestJson(path, { method, body, token })
}

async function requestJson(path, { method, body, token }) {
  let response
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(55000),
    })
  } catch {
    throw new Error('서버에 연결하지 못했습니다. 네트워크를 확인하고 다시 시도해 주세요.')
  }
  let data
  try {
    data = await response.json()
  } catch {
    throw new Error('서버 함수에 연결할 수 없습니다.')
  }
  if (!response.ok) {
    const error = new Error(data.error || '요청에 실패했습니다.')
    error.code = data.code
    error.indexUrl = data.indexUrl
    throw error
  }
  return data
}
