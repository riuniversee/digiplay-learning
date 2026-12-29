import { getSession, saveSession } from './lib/auth.js';
import { callApi, isLocalPreviewMode } from './services/api.js';

if (getSession()) {
  window.location.href = 'dashboard.html';
}

const tabStudent = document.getElementById('tab-student');
const tabAdmin = document.getElementById('tab-admin');
const studentForm = document.getElementById('student-form');
const adminForm = document.getElementById('admin-form');

const studentClassInput = document.getElementById('student-class');
const studentNameInput = document.getElementById('student-name');
const studentAbsenInput = document.getElementById('student-absen');
const studentSubmitBtn = document.getElementById('student-submit-btn');

const adminEmailInput = document.getElementById('admin-email');
const adminPasswordInput = document.getElementById('admin-password');
const togglePasswordBtn = document.getElementById('toggle-password');
const adminSubmitBtn = document.getElementById('admin-submit-btn');

const errorBox = document.getElementById('login-error');
const modeInfoBox = document.getElementById('mode-info');
const previewBox = document.getElementById('preview-credentials');

if (isLocalPreviewMode()) {
  modeInfoBox.textContent =
    'Mode Pratinjau Lokal aktif (GAS_WEB_APP_URL di config.js belum diisi). Data tersimpan sementara di browser.';
  modeInfoBox.classList.remove('hidden');
  previewBox.classList.remove('hidden');
}

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.classList.remove('hidden');
}

function clearError() {
  errorBox.textContent = '';
  errorBox.classList.add('hidden');
}

function switchRoleTab(role) {
  clearError();
  const isStudent = role === 'student';

  tabStudent.classList.toggle('active', isStudent);
  tabStudent.setAttribute('aria-selected', String(isStudent));

  tabAdmin.classList.toggle('active', !isStudent);
  tabAdmin.setAttribute('aria-selected', String(!isStudent));

  studentForm.classList.toggle('hidden', !isStudent);
  adminForm.classList.toggle('hidden', isStudent);
}

tabStudent.addEventListener('click', () => switchRoleTab('student'));
tabAdmin.addEventListener('click', () => switchRoleTab('admin'));

togglePasswordBtn.addEventListener('click', () => {
  const isHidden = adminPasswordInput.type === 'password';
  adminPasswordInput.type = isHidden ? 'text' : 'password';
  togglePasswordBtn.textContent = isHidden ? 'Tutup' : 'Lihat';
});

studentForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();

  const class_name = studentClassInput.value.trim();
  const name = studentNameInput.value.trim();
  const absen = studentAbsenInput.value.trim();

  if (!class_name || !name || !absen) {
    showError('Kelas, nama lengkap, dan nomor absen wajib diisi.');
    return;
  }

  studentSubmitBtn.disabled = true;
  studentSubmitBtn.textContent = 'Memproses...';

  try {
    const result = await callApi(
      'login',
      { role: 'student', class_name, name, absen },
      { token: '' }
    );
    saveSession(result);
    window.location.href = 'dashboard.html';
  } catch (err) {
    showError(err.message || 'Gagal masuk sebagai siswa.');
  } finally {
    studentSubmitBtn.disabled = false;
    studentSubmitBtn.textContent = 'Masuk sebagai Siswa →';
  }
});

adminForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();

  const email = adminEmailInput.value.trim();
  const password = adminPasswordInput.value;

  if (!email || !password) {
    showError('Email dan password admin wajib diisi.');
    return;
  }

  adminSubmitBtn.disabled = true;
  adminSubmitBtn.textContent = 'Memeriksa akun...';

  try {
    const result = await callApi(
      'login',
      { role: 'admin', email, password },
      { token: '' }
    );
    saveSession(result);
    window.location.href = 'dashboard.html';
  } catch (err) {
    showError(err.message || 'Gagal login sebagai admin.');
  } finally {
    adminSubmitBtn.disabled = false;
    adminSubmitBtn.textContent = 'Masuk sebagai Admin →';
  }
});
