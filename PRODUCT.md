# Product

## Register

product

## Users

Tim dev internal kecil (5-10 orang) yang dipimpin/dipakai sendiri oleh
pemilik produk. Pengguna sudah technical (developer + tech lead), familiar
dengan tools seperti GitHub, VS Code, terminal. Dipakai harian saat sprint
aktif — pagi (standup, planning), siang (eksekusi task), sore (review/PR).

Konteks pemakaian: bersamaan dengan IDE & GitHub di multi-monitor. Tool
ini bukan satu-satunya yang dibuka — harus tetap responsif walau tidak
fokus utama.

## Product Purpose

Task tracker ringan dan cepat untuk tim dev kecil. Reliability dan
workflow lebih penting daripada visual polish.

Cakupan: Kanban board, task detail, integrasi git (commit/PR linking,
branch suggestion), code review checklist, mention & komentar, activity
feed, cycle time metrics, quick capture.

Sukses = tim memilih tool ini di atas opsi lain (Jira, Linear, GitHub
Projects) untuk kerja harian, dan tetap dipakai konsisten setelah 3 bulan.

## Brand Personality

Calm, approachable, organized. Mirip Notion / Height — tool yang nyaman
dipakai berjam-jam tanpa fatigue. Bukan flashy, bukan corporate, bukan
hyper-minimal terminal.

Suara UI: ringkas, natural, tanpa jargon korporat. "Add task" bukan
"Create new task entity". Empty state ngomong seperti rekan kerja, bukan
seperti dokumen produk.

## Anti-references

- **Jira / Azure DevOps** — enterprise bloat. Tab tumpang tindih, dialog
  konfirmasi di mana-mana, konfigurasi berlebih, navigasi dalam.
- **Generic AI SaaS template** — gradient ungu-biru mesh, bento grid,
  hero stats template, glassmorphism dekoratif.
- **Trello / Asana cute** — ilustrasi karakter, palet candy, animasi
  berlebihan yang bikin terasa konsumer.

## Design Principles

1. **Quiet by default.** UI adalah latar; task dan flow yang jadi tokoh
   utama. Chrome minimal, kontras dipakai untuk hierarki, bukan dekorasi.

2. **Workflow over polish.** Saat ada tradeoff, menangkan workflow.
   Jangan menambahkan decoration kalau bikin interaksi sehari-hari lebih
   pelan atau lebih bising.

3. **Trust the user.** Pengguna technical — tidak perlu hand-holding,
   tidak konfirm setiap aksi, tidak tooltip di tombol yang sudah jelas.

4. **Speed feels right.** Quick capture, keyboard shortcuts, optimistic
   update terasa instan. Loading spinner adalah kegagalan UX yang harus
   dijustifikasi, bukan default.

5. **Anti-bloat.** Sebelum menambah menu/setting/halaman, tanya: bisakah
   ini diselesaikan dengan affordance yang sudah ada? Jawaban "tidak"
   harus eksplisit.

## Accessibility & Inclusion

Target: WCAG AA contrast, full keyboard navigation, focus visible di
semua interactive element, semantic HTML defaults. Tidak ada keharusan
audit screen reader formal (audiens internal), tapi tidak boleh secara
aktif mematahkan AT defaults.

Reduced motion dihormati lewat `prefers-reduced-motion`.
