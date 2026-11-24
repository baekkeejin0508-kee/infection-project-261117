import './style.css'
import { auth, db, isAdminUid, firebaseConfigured } from './firebaseConfig.js'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import {
  collection,
  getDocs,
  doc,
  deleteDoc,
  query,
  orderBy
} from 'firebase/firestore'

const $ = (selector) => document.querySelector(selector)

let allRecords = []
let activeDates = new Set()
let selectedRecordId = null
let toastTimer = null

function notify(message) {
  const toast = $('#admin-toast')
  if (!toast) return
  toast.textContent = message
  toast.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.hidden = true
  }, 4000)
}

function formatDate(dateObj) {
  if (!(dateObj instanceof Date) || isNaN(dateObj.getTime())) return '날짜 미상'
  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const d = String(dateObj.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatDateTime(dateObj) {
  if (!(dateObj instanceof Date) || isNaN(dateObj.getTime())) return '-'
  return dateObj.toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const kindLabels = {
  discussion: '모둠 토의',
  submission: '모의실습 제출',
  handoff: '교사 질문',
  question: '보건튜터 질문',
}

// 1. Authentication & Permission Gatekeeper
if (!firebaseConfigured) {
  alert('Firebase 설정이 완료되지 않았습니다. .env.local 설정을 확인해 주세요.')
  window.location.replace('./')
} else {
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      alert('교사 권한 확인을 위해 로그인이 필요합니다.')
      window.location.replace('./')
      return
    }

    // Check admin UID
    const isAdmin = isAdminUid(user.uid)
    if (!isAdmin) {
      try {
        const tokenResult = await user.getIdTokenResult()
        if (tokenResult.claims.tutorRole !== 'teacher') {
          alert('교사(관리자) 계정만 접근할 수 있는 페이지입니다.')
          window.location.replace('./')
          return
        }
      } catch {
        alert('접근 권한이 없습니다.')
        window.location.replace('./')
        return
      }
    }

    // Render User Info in Header
    $('#admin-user-info').textContent = `${user.displayName || user.email || '교사'} (${user.email || user.uid.slice(0, 6)})`
    
    // Load student records from Firestore
    await loadStudentActivities()
  })
}

// 2. Fetch all student activities
async function loadStudentActivities() {
  if (!db) return
  try {
    $('#date-filters').innerHTML = '<p class="muted">데이터를 불러오는 중입니다...</p>'
    
    const activitiesRef = collection(db, 'studentActivities')
    const q = query(activitiesRef, orderBy('createdAt', 'desc'))
    const snapshot = await getDocs(q).catch(async () => {
      return await getDocs(activitiesRef)
    })

    allRecords = []
    snapshot.forEach((docSnap) => {
      const data = docSnap.data()
      let createdAtDate = null
      if (data.createdAt?.toDate) {
        createdAtDate = data.createdAt.toDate()
      } else if (data.createdAt) {
        createdAtDate = new Date(data.createdAt)
      } else {
        createdAtDate = new Date()
      }

      allRecords.push({
        id: docSnap.id,
        ...data,
        createdAtDate,
        dateKey: formatDate(createdAtDate),
      })
    })

    allRecords.sort((a, b) => b.createdAtDate - a.createdAtDate)

    renderDateFilters()
    renderStudentList()
  } catch (error) {
    console.error('Error fetching records:', error)
    notify('학생 활동 기록을 불러오지 못했습니다: ' + error.message)
    $('#date-filters').innerHTML = '<p class="error">데이터 불러오기 실패</p>'
  }
}

// 3. Render Date Checkboxes
function renderDateFilters() {
  const container = $('#date-filters')
  container.innerHTML = ''

  const dateMap = new Map()
  allRecords.forEach((rec) => {
    const d = rec.dateKey
    dateMap.set(d, (dateMap.get(d) || 0) + 1)
  })

  const uniqueDates = Array.from(dateMap.keys()).sort().reverse()

  if (uniqueDates.length === 0) {
    container.innerHTML = '<p class="muted">저장된 탐구 데이터가 없습니다.</p>'
    return
  }

  activeDates = new Set(uniqueDates)

  uniqueDates.forEach((dateStr) => {
    const label = document.createElement('label')
    label.className = 'checkbox-label'

    const cb = document.createElement('input')
    cb.type = 'checkbox'
    cb.value = dateStr
    cb.checked = true
    cb.addEventListener('change', () => {
      if (cb.checked) {
        activeDates.add(dateStr)
      } else {
        activeDates.delete(dateStr)
      }
      renderStudentList()
    })

    label.appendChild(cb)
    const count = dateMap.get(dateStr)
    label.appendChild(document.createTextNode(` ${dateStr} (${count}건)`))
    container.appendChild(label)
  })
}

$('#select-all-dates')?.addEventListener('click', () => {
  const checkboxes = document.querySelectorAll('#date-filters input[type="checkbox"]')
  const allChecked = Array.from(checkboxes).every((cb) => cb.checked)
  checkboxes.forEach((cb) => {
    cb.checked = !allChecked
    if (cb.checked) activeDates.add(cb.value)
    else activeDates.delete(cb.value)
  })
  renderStudentList()
})

// 4. Render Student Activity List
function renderStudentList() {
  const listContainer = $('#student-list')
  listContainer.innerHTML = ''

  const filtered = allRecords.filter((rec) => activeDates.has(rec.dateKey))
  $('#student-count-badge').textContent = `${filtered.length}건`

  if (filtered.length === 0) {
    listContainer.innerHTML = '<p class="muted">선택된 날짜의 활동이 없습니다.</p>'
    $('#detail-view').hidden = true
    $('#detail-empty-state').hidden = false
    return
  }

  filtered.forEach((record) => {
    const item = document.createElement('div')
    item.className = 'activity-list-item'
    if (record.id === selectedRecordId) item.classList.add('active')

    const titleRow = document.createElement('div')
    titleRow.className = 'item-header'

    const studentName = record.userName || record.studentName || record.userEmail?.split('@')[0] || '학생'
    const timeStr = record.createdAtDate.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    titleRow.innerHTML = `<strong>${studentName}</strong> <small>(${record.dateKey} ${timeStr})</small>`

    const subRow = document.createElement('div')
    subRow.className = 'item-sub'
    const kindText = kindLabels[record.kind] || record.kind || '활동'
    subRow.innerHTML = `<span class="tag">${record.disease || '감염병'}</span> <span class="tag-kind">${kindText}</span> <span>${record.group || '모둠 미지정'}</span>`

    item.appendChild(titleRow)
    item.appendChild(subRow)

    item.addEventListener('click', () => {
      selectedRecordId = record.id
      document.querySelectorAll('.activity-list-item').forEach((el) => el.classList.remove('active'))
      item.classList.add('active')
      showDetail(record)
    })

    listContainer.appendChild(item)
  })

  if (selectedRecordId) {
    const found = filtered.find((r) => r.id === selectedRecordId)
    if (found) showDetail(found)
    else showDetail(filtered[0])
  } else if (filtered.length > 0) {
    showDetail(filtered[0])
  }
}

// 5. Render Detail View (Infection Exploration Text / Q&A)
function showDetail(record) {
  selectedRecordId = record.id
  $('#detail-empty-state').hidden = true
  $('#detail-view').hidden = false

  const studentName = record.userName || record.studentName || '학생'
  const email = record.userEmail || record.email || '-'
  $('#detail-student-name').textContent = `${studentName} (${email})`
  $('#detail-disease-pill').textContent = record.disease || '감염병'
  $('#detail-kind-pill').textContent = kindLabels[record.kind] || record.kind || '탐구 활동'
  $('#detail-meta').textContent = `기록 일시: ${formatDateTime(record.createdAtDate)} · 소속 모둠: ${record.group || '미입력'}`

  const contentBox = $('#detail-content-box')
  contentBox.innerHTML = ''

  if (record.question || record.answer) {
    const qBox = document.createElement('div')
    qBox.className = 'qa-card question'
    qBox.innerHTML = `<h4>학생 질문</h4><p>${record.question || '-'}</p>`
    contentBox.appendChild(qBox)

    if (record.answer) {
      const aBox = document.createElement('div')
      aBox.className = 'qa-card answer'
      aBox.innerHTML = `<h4>보건튜터 답변</h4><p>${record.answer}</p>`
      contentBox.appendChild(aBox)
    }
  } else if (record.content) {
    const pre = document.createElement('pre')
    pre.className = 'record-text-pre'
    pre.textContent = record.content
    contentBox.appendChild(pre)
  } else {
    contentBox.innerHTML = '<p class="muted">작성된 내용이 없습니다.</p>'
  }

  // Delete Action
  const deleteBtn = $('#delete-record-btn')
  deleteBtn.onclick = () => deleteRecord(record)
}

// 6. Delete Record
async function deleteRecord(record) {
  if (!confirm(`정말로 "${record.userName || '학생'}"의 활동 기록을 삭제하시겠습니까?`)) return

  try {
    const docRef = doc(db, 'studentActivities', record.id)
    await deleteDoc(docRef)

    notify('기록이 정상적으로 삭제되었습니다.')
    allRecords = allRecords.filter((r) => r.id !== record.id)
    selectedRecordId = null
    renderDateFilters()
    renderStudentList()
  } catch (error) {
    console.error('Delete error:', error)
    notify('기록 삭제에 실패했습니다: ' + error.message)
  }
}

// Logout Button
$('#admin-logout-btn')?.addEventListener('click', async () => {
  await signOut(auth)
  window.location.replace('./')
})
