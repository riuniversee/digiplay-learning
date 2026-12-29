# Product Requirements Document (PRD): Spreadsheet-Backed LMS

## 1. Ringkasan & Tujuan Produk
Membangun **Learning Management System (LMS)** berbasis web yang ringan, terstruktur, dan modern dengan **Google Spreadsheet** sebagai basis data utama (dihubungkan melalui **Google Apps Script Web App**). Sistem mendukung **multi-role access** (`admin` / pengajar dan `student` / siswa), penyampaian materi video YouTube (`<iframe>`), kuis/latihan soal otomatis, pengumpulan tugas/catatan belajar, pengumuman kelas, serta pelacakan progres belajar.

## 2. Peran Pengguna & Matriks Hak Akses (RBAC)
1. **Admin / Pengajar (`role: "admin"`):**
   - Akses penuh ke `/admin/dashboard`.
   - Melihat metrik ringkasan: total siswa aktif, total materi terpublikasi, rata-rata progres kelas, dan jumlah pengumpulan tugas.
   - **Manajemen Materi (`Courses`):** tambah, edit, hapus, ubah urutan (`order_index`), dan ubah status (`published` / `draft`).
   - **Manajemen Kuis/Tugas (`Assignments` & `Submissions`):** membuat soal pilihan ganda/isian singkat atau tugas per modul, serta melihat/menilai jawaban siswa.
   - **Pengumuman (`Announcements`):** membuat, menyunting, dan menghapus pengumuman untuk siswa.
   - **Manajemen Siswa (`Users`):** menambah akun siswa, mereset password/PIN, mengaktifkan/menonaktifkan akun (`active` / `inactive`), dan memfilter daftar siswa.
2. **Siswa (`role: "student"`):**
   - Akses ke `/dashboard` dan sub-halaman pembelajaran/kuis/tugas.
   - Melihat pengumuman terbaru dari pengajar.
   - Memilih dan mempelajari modul/materi (`published`) lengkap dengan pemutar video YouTube (`<iframe>`) dan deskripsi/ringkasan.
   - Menandai materi sebagai "Selesai" (`Progress`) dan memantau persentase penyelesaian belajar.
   - Mengerjakan kuis/tugas terkait materi dan melihat skor/status pengumpulan.
   - Dilarang mengakses `/admin/dashboard` atau endpoint/aksi khusus admin (otomatis diarahkan ke `/dashboard` dan ditolak di backend).

## 3. Spesifikasi Fitur Lengkap

### 3.1 Autentikasi, Sesi & Proteksi Rute
- Halaman `/login` dengan form `email` dan `password` (serta toggle tampilkan/sembunyikan password).
- Validasi akun ke sheet `Users`:
  - Tolak jika email tidak ditemukan atau password tidak sesuai.
  - Tolak jika `status !== "active"` dengan pesan jelas bahwa akun sedang nonaktif.
- Penyimpanan sesi: simpan data sesi pengguna yang tervalidasi beserta waktu kedaluwarsa (`expiresAt`) dan cek sesi di setiap rute terproteksi.
- Tombol **Logout** tersedia di navigasi utama untuk menghapus sesi dan kembali ke `/login`.
- Proteksi rute:
  - Belum login + akses `/dashboard` atau `/admin/dashboard` -> redirect ke `/login`.
  - Sudah login sebagai `student` + akses `/admin/dashboard` -> redirect ke `/dashboard`.
  - Sudah login sebagai `admin` + akses `/dashboard` -> boleh melihat pratinjau atau diarahkan ke `/admin/dashboard` sesuai navigasi.

### 3.2 Dashboard Siswa (`/dashboard`)
- **Top Bar / Header:** nama siswa, badge role, indikator progres (`X / Y materi selesai` + progress bar persentase), dan tombol Logout.
- **Banner Pengumuman:** menampilkan pengumuman aktif terbaru (bisa ditutup/diperluas jika lebih dari satu).
- **Area Utama Pembelajaran (2 kolom di desktop, 1 kolom di mobile):**
  - **Kolom Kiri / Utama:**
    - Pemutar video YouTube tersemat menggunakan `<iframe>` di dalam kontainer responsif `aspect-video w-full rounded-xl overflow-hidden`:
      ```html
      <iframe
        width="560"
        height="315"
        src="[https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV](https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV)"
        title="YouTube video player"
        frameborder="0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerpolicy="strict-origin-when-cross-origin"
        allowfullscreen
      ></iframe>
      ```
    - Judul materi aktif, kategori/modul, deskripsi lengkap/catatan materi, serta tombol **"Tandai Selesai"** / status **"Sudah Selesai"** (tersimpan ke sheet `Progress`).
    - Tombol navigasi **"Materi Sebelumnya"** dan **"Materi Berikutnya"** untuk mempermudah alur belajar.
    - **Bagian Kuis & Tugas Materi:** jika materi memiliki kuis pilihan ganda atau form pengumpulan tugas (link/teks jawaban), siswa dapat mengirim jawaban dan melihat hasil/statusnya.
  - **Kolom Kanan / Sidebar Materi:**
    - Pencarian/filter materi ("Semua", "Belum Selesai", "Selesai").
    - Daftar modul terurut berdasarkan `order_index` dengan nomor urut, durasi/label singkat, dan status centang selesai. Klik item akan mengganti video dan konten aktif.

### 3.3 Dashboard Admin (`/admin/dashboard`)
- Navigasi tab/bagian yang jelas:
  1. **Ringkasan & Progres Siswa:** kartu statistik (Total Siswa Aktif, Total Materi Terpublikasi, Rata-rata Progres Kelas, Total Pengumpulan) + tabel rekap progres per siswa.
  2. **Kelola Materi (`Courses`):**
     - Form tambah & edit materi: `title`, `category` (opsional), `description`, `youtube_url` (mendukung `watch?v=...`, `youtu.be/...`, `embed/...`, atau ID 11 karakter), `order_index`, `is_published`.
     - Parser otomatis YouTube menjadi `https://www.youtube.com/embed/{VIDEO_ID}` + **live preview** `<iframe>` di dalam form sebelum disimpan.
     - Tabel daftar materi dengan tombol Edit, Toggle Publish/Draft, dan Hapus (dengan konfirmasi).
  3. **Kelola Kuis & Tugas (`Assignments` & `Submissions`):**
     - Form tambah kuis pilihan ganda (pertanyaan, 4 opsi, kunci jawaban, terhubung ke `course_id`) atau tugas teks/link.
     - Daftar jawaban/pengumpulan siswa dengan fitur input nilai/feedback oleh admin.
  4. **Kelola Pengumuman (`Announcements`):**
     - Form buat/hapus pengumuman (`title`, `message`, `is_active`).
  5. **Kelola Siswa (`Users`):**
     - Form tambah akun (`name`, `email`, `password`, `role`, `status`).
     - Tabel pengguna dengan aksi ubah status `active`/`inactive`, reset password, dan hapus akun (cegah admin menghapus dirinya sendiri).

## 4. Skema Database Google Spreadsheet (5 Tab)
1. **`Users`**:
   `id` | `name` | `email` | `password` | `role` (`admin` | `student`) | `status` (`active` | `inactive`) | `created_at`
2. **`Courses`**:
   `id` | `title` | `category` | `description` | `youtube_embed_src` | `order_index` | `is_published` (`TRUE` | `FALSE`) | `created_at`
3. **`Progress`**:
   `id` | `user_id` | `course_id` | `is_completed` (`TRUE` | `FALSE`) | `completed_at`
4. **`Assignments`**:
   `id` | `course_id` | `type` (`quiz` | `task`) | `question` | `options_json` | `correct_answer` | `points`
5. **`Submissions`**:
   `id` | `assignment_id` | `user_id` | `answer` | `score` | `feedback` | `submitted_at`
6. **`Announcements`**:
   `id` | `title` | `message` | `is_active` (`TRUE` | `FALSE`) | `created_at`

## 5. Standar Teknis, Keamanan & Kualitas Kode
- **Konfigurasi Lingkungan:** URL Google Apps Script Web App dan kunci API/token (jika dipakai) wajib dibaca dari environment variable (`.env.local` / `.env`), tidak boleh di-hardcode di kode komponen.
- **Validasi & Error Handling:** setiap form memiliki validasi input wajib dan pesan error spesifik; setiap request API memiliki state `loading`, penanganan error jaringan/CORS/HTTP, dan notifikasi sukses/gagal yang jelas.
- **Komponen Modular:** pisahkan logika pemanggilan API (`services/`), helper parsing URL YouTube & progres (`lib/`), tipe data (`types/`), dan komponen UI (`components/`).
- **Responsivitas & Aksesibilitas:** tata letak rapi di lebar layar `375px` hingga `1440px`, kontras teks terbaca, serta tombol/input memiliki label dan status disabled saat proses submit berlangsung.
## 6. Referensi Desain & Tata Letak (UI Direction)
- **Nuansa & Gaya:** Clean minimalist light UI (`#F8FAFC` / `#FFFFFF` surface, border halus `1px`, tipografi jelas) dipadukan dengan *hero banner* gelap (`#0F172A` / `#111827`) berteks putih dan tombol aksi kontras.
- **Struktur Navigasi:**
  - Sidebar kiri tetap di desktop (`drawer` responsif di mobile) dengan bagian `AKSES SISTEM` (menampilkan peran aktif) dan menu:
    - Untuk Admin: `Dashboard Overview`, `Pengguna & Peran`, `Semua Kelas`, `Pantau Nilai`.
    - Untuk Siswa: `Dashboard Overview`, `Kelas Saya`, `Tugas & Kuis`, `Nilai Saya`.
  - Topbar berisi tombol refresh/sinkronisasi data Spreadsheet dan menu profil/logout.
- **Komponen Dashboard:**
  - Hero banner sambutan di bagian atas area konten dengan tombol CTA cepat di sisi kanan.
  - Baris 4 kartu metrik (`Total Kelas`, `Tugas & Project`, `Evaluasi Kuis`, `Nilai / Progres`) dengan angka besar dan label kecil di sampingnya.
  - Bagian `Daftar Seluruh Kelas` / `Daftar Modul` dalam bentuk grid kartu (3 kolom di layar lebar) yang memuat kode/tag, badge status, judul, deskripsi ringkas, info pengajar/jumlah konten, dan tombol `Buka Kelas ->`.
- **Tampilan Di Dalam Kelas / Pembelajaran:**
  - Ketika kelas atau materi dipilih, tampilkan pemutar video responsif (`aspect-video w-full`) menggunakan `<iframe>` YouTube:
    ```html
    <iframe
      width="560"
      height="315"
      src="[https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV](https://www.youtube.com/embed/T3O8tZ0Nw5o?si=Y86bh1TlX8ov4XCV)"
      title="YouTube video player"
      frameborder="0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      referrerpolicy="strict-origin-when-cross-origin"
      allowfullscreen
    ></iframe>
    ```
  - Di bawah/samping video tersedia daftar materi/pertemuan dalam kelas tersebut, tombol tandai selesai (`Progress`), form pengumpulan tugas/kuis (`Submissions`), serta tampilan nilai/status (`Pantau Nilai` / `Nilai Saya`).