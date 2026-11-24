import { auth, googleProvider, firebaseConfigured, isAdminUid } from './firebaseConfig.js'
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'

let currentUser = null
let role = ''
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
    let nextRole = ''

    if (user) {
      // 1. First check if user UID is in VITE_FIREBASE_ADMIN_UID list (client-side admin role)
      if (isAdminUid(user.uid)) {
        nextRole = 'teacher'
      } else {
        // 2. Otherwise fallback to custom claims if provided by tutor server
        try {
          const tokenResult = await user.getIdTokenResult()
          nextRole = tokenResult.claims.tutorRole || 'student'
        } catch {
          nextRole = 'student'
        }
      }
    }

    if (currentGeneration !== generation) return
    role = nextRole
    listener(currentUser, role)
  })
}

export const session = () => ({
  user: currentUser,
  role,
  isAdmin: Boolean(currentUser && (role === 'teacher' || isAdminUid(currentUser.uid)))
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

export async function apiRequest(path, { method = 'GET', body } = {}) {
  if (!currentUser) throw new Error('로그인 후 이용할 수 있습니다.')
  const token = await currentUser.getIdToken()
  let response
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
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
  if (!response.ok) throw new Error(data.error || '요청에 실패했습니다.')
  return data
}
