# Laris — Design System Specification (`DESIGN.md`)

> Dokumentasi desain terbaru untuk **Laris** — Platform Operasional UMKM F&B Terpadu.  
> Dokumen ini mencerminkan implementasi aktual pada aplikasi React + Vite + Tailwind CSS v4 serta file showcase mandiri `public/laris.html`.

---

## 1. Identitas Visual & Arah Estetika

- **Konsep**: *Atmospheric Deep Navy Liquid Glass* — nuansa gelap elegan, netral, dan universal untuk seluruh sektor UMKM F&B (restoran cepat saji, warung makan modern, bakery, minuman kekinian, kedai kopi, hingga katering).
- **Karakter Permukaan**: Kaca buram optik (*optical frost*), kilau kaustik diagonal, tepi *specular rim* keliling, dan tombol utama *ice-white luminous meniscus*.
- **Atmosfer Latar**: Lapisan *radial gradient* Deep Navy dengan 3 orb atmosferik yang melayang halus dan bereaksi terhadap guliran halaman (*parallax depth*).
- **Aset Visual**: 6 ilustrasi F&B *stylized* (panorama hero, scene ekosistem bawah, dan 4 ilustrasi kartu modul: POS, Inventori/SAK EMKM, Studio SVG, Analitik). Seluruh gambar dipadukan mulus ke latar menggunakan `.img-blend-mask` dan *scrim* atmosferik.

---

## 2. Sistem Warna (Color Tokens)

Semua token didefinisikan di `:root` pada `src/index.css`.

### Latar & Permukaan
| Token | Nilai | Penggunaan |
| --- | --- | --- |
| `--bg-canvas` | `#090B12` | Kanvas dasar tergelap |
| `--bg-deep` | `#141622` | Transisi latar bagian dalam & tooltip grafik |
| `--bg-plum` | `#1C1C28` | Warna utama *Deep Navy* & latar `<option>` |
| `--bg-surface` | `rgba(28, 30, 44, 0.42)` | Basis kartu kaca transparan |
| `--bg-surface-solid` | `#1C1C28` | Fallback solid permukaan |
| `--bg-subtle` | `rgba(255, 255, 255, 0.06)` | Area sekunder halus |
| `--border` | `rgba(255, 255, 255, 0.16)` | Garis tepi kaca standar |
| `--border-strong` | `rgba(255, 255, 255, 0.30)` | Garis tepi kaca aktif/hover |

### Teks & Aksen
| Token | Nilai | Penggunaan |
| --- | --- | --- |
| `--ink` | `#F1F5FA` | Teks utama (kontras tinggi di atas navy) |
| `--ink-secondary` | `#BAC4D8` | Teks sekunder, subjudul, deskripsi |
| `--ink-muted` | `#8290AC` | Label metadata, header kategori sidebar, axis grafik |
| `--slate` | `#4F5F76` | Kedalaman orb atmosfer & shadow tombol utama |
| `--accent` | `#9AA6C0` | Aksen perak-baja, batang grafik pendapatan |
| `--accent-hover` | `#C2CCE0` | Hover state aksen |
| `--accent-2` | `#EEF3FA` | *Glowing Ice-White* — garis grafik, tombol utama, fokus ring, spotlight |
| `--accent-soft` | `rgba(154, 166, 192, 0.18)` | Latar aksen transparan |

### Warna Semantik Status
| Token | Nilai | Soft Background | Penggunaan |
| --- | --- | --- | --- |
| `--success` | `#34D399` | `rgba(52, 211, 153, 0.14)` | Laba kotor, stok Aman, faktur Lunas, Debit jurnal |
| `--warn` | `#FBBF24` | `rgba(251, 191, 36, 0.14)` | Stok Menipis, saran Menunggu, Kredit jurnal, utang belum lunas |
| `--danger` | `#FB7185` | `rgba(251, 113, 133, 0.14)` | Stok Kritis, error, tombol Tolak, Top Loser |

### Gradien Latar Global (`body`)
```css
background:
  radial-gradient(circle at 14% 12%, rgba(79, 95, 118, 0.36), transparent 44%),
  radial-gradient(circle at 86% 20%, rgba(154, 166, 192, 0.24), transparent 42%),
  radial-gradient(circle at 48% 88%, rgba(238, 243, 250, 0.11), transparent 46%),
  radial-gradient(circle at 72% 68%, rgba(79, 95, 118, 0.22), transparent 40%),
  linear-gradient(180deg, #090B12 0%, #12141E 46%, #1C1C28 100%);
background-attachment: fixed;
```

### Pengecualian Struk Thermal (`#receipt-print-area`)
- Selalu **hitam-di-atas-putih polos** (`bg-white text-[#111318]`, `@media print` memaksa `#FFFFFF` & `#000000`).
- Tanpa efek kaca, spotlight, ataupun rotasi 3D.
- Lebar cetak fixed `320px`, terpusat horizontal.

---

## 3. Tipografi

Seluruh tipografi diseragamkan ke satu keluarga font modern: **Plus Jakarta Sans** (`ital,wght@0,200..800;1,200..800`), dimuat dari Google Fonts di `index.html`, `public/laris.html`, dan digunakan pada template `src/lib/svgStudio.ts`.

| Token | Font Stack | Keterangan |
| --- | --- | --- |
| `--font-display` | `'Plus Jakarta Sans', system-ui, -apple-system, sans-serif` | Heading (`h1`–`h4`), `letter-spacing: -0.025em` |
| `--font-body` | `'Plus Jakarta Sans', system-ui, -apple-system, sans-serif` | Teks isi, tombol, navigasi |
| `--font-mono` | `'Plus Jakarta Sans', system-ui, -apple-system, sans-serif` | Angka nominal/tabel dengan `font-variant-numeric: tabular-nums` (`.font-mono-num`) |

### Skala Aksesibilitas
- Standar (`html`): `15px`
- Mode Teks Lebih Besar (`html.text-scale-lg`, tersimpan di `localStorage` key `laris_large_text`): `17px`

---

## 4. Sistem Komponen Liquid Glass (`@layer components`)

> **Aturan Penting Tailwind v4**: Seluruh kelas Liquid Glass (`.surface`, `.btn-coral`, `.btn-glass`, `.floating-pill`, `.floating-sidebar`, `.spotlight-surface`) **wajib** berada di dalam `@layer components` agar utilitas Tailwind seperti `lg:sticky`, `overflow-hidden`, `rounded-3xl`, dan `p-5` tetap memiliki prioritas lebih tinggi.

| Kelas | Karakter Visual & Perilaku |
| --- | --- |
| `.surface` | Kartu kaca utama: *linear-gradient* diagonal kaustik, `border-radius: 22px`, `backdrop-filter: blur(26px) saturate(185%)`, *multi-edge inset specular rim*, dan bayangan dalam lembut. |
| `.surface-subtle` | Panel dalam/item keranjang: `border-radius: 14px`, `blur(14px) saturate(150%)`. |
| `.glass-panel` | Panel rail kaca standar (digunakan untuk elemen kromatik tambahan). |
| `.glass-input` | Input cekung (*recessed glass*): latar gelap transparan, *inset top shadow*, fokus ring `#EEF3FA` + halo `#9AA6C0`. |
| `.btn-coral` | Tombol aksi utama (*ice-white luminous refraction*): gradasi putih es `#FFFFFF → #E8EFFA → #C2CEE4`, teks navy gelap `#141622`, animasi *light-sweep sheen* diagonal (`::before`) saat hover. |
| `.btn-glass` | Tombol sekunder kaca: transparan mengkilap, teks `#F1F5FA`, animasi *light-sweep sheen* diagonal (`::before`) saat hover. |
| `.floating-pill` | Navigasi kapsul mengambang (*header landing* & *topbar mobile*): `border-radius: 9999px`, `blur(28px) saturate(195%)`, tepi specular 360°. |
| `.floating-sidebar` | Sidebar desktop mengambang terpisah: `rounded-3xl`, `blur(30px) saturate(195%)`, jarak lega dari tepi layar (`ml-4 my-4`, `h-[calc(100vh-2rem)] sticky top-4`). |
| `.spotlight-surface` | Overlay pendaran radial mengikuti kursor (`--mx`, `--my`, `--spot-opacity`): `::before` mempertajam garis tepi (*mask-composite exclude*), `::after` memancarkan cahaya kaustik perak-es lembut. |
| `.tilt-glare` | Pantulan kilau specular dinamis pada kartu 3D tilt mengikuti kursor. |

---

## 5. Sistem Gerak & 6 Efek Interaktif Premium

Semua primitif gerak terpusat di `src/components/MotionPrimitives.tsx` (dengan replikasi vanilla JS di `public/laris.html`).

### Konstanta Fisika
- `SPRING_SNAPPY`: `{ stiffness: 400, damping: 29, mass: 0.85 }`
- `SPRING_SMOOTH`: `{ stiffness: 300, damping: 27, mass: 0.92 }`
- `SPRING_BOUNCY`: `{ stiffness: 340, damping: 22, mass: 0.82 }`
- `MASK_EASE`: `[0.22, 1, 0.36, 1]`

### Daftar Efek Aktif
1. **Magnetic Button (`SpringButton` / `MagneticButton`)**
   - Tarikan magnet pegas halus ke arah kursor maksimal `±5px` (`horizontal`) & `±4px` (`vertical`).
   - Digerakkan dengan `useMotionValue` + `useSpring` (`stiffness: 260, damping: 20, mass: 0.55`).
   - Otomatis aktif di seluruh `.btn-coral` dan `.btn-glass` yang menggunakan `SpringButton`. Nonaktif saat `disabled`.
2. **Spotlight Card (`SpotlightCard`)**
   - Memperbarui CSS variable `--mx`, `--my`, `--spot-opacity` langsung pada DOM ref (*zero React re-render*).
   - Diterapkan pada **tabel panjang, panel grafik, form mutasi, keranjang kasir sticky, modal registrasi, dan banner sinyal pemasaran** (tanpa tilt agar teks & input tetap tajam).
3. **3D Tilt Card (`TiltCard`, `TiltButton`, `ShowcaseCarouselCard`)**
   - Menggabungkan *Spotlight* + rotasi perspektif 3D halus (`transformPerspective: 980px` / `1050px`, sudut `±3.5°` s.d. `±5°`) + lapisan `.tilt-glare`.
   - Diterapkan pada **kartu KPI (`Ringkasan`, `Laporan`, `Pembelian`), kartu menu kasir, kartu takaran resep, kartu saran beli, kartu kampanye, kartu pilih peran registrasi, serta kartu aktif carousel 3D landing**.
4. **Scroll Reveal & Mask Reveal (`ScrollReveal`, `MaskReveal`)**
   - Sapuan `clip-path: inset(...)` + pergeseran halus vertikal (`y: 18–22px → 0`) saat elemen masuk viewport (`once: true, amount: 0.08–0.12`).
   - Transisi antar 12 halaman operasional menggunakan `AnimatePresence mode="wait"` + `clip-path` mask directional slide.
5. **Count-Up Numbers (`AnimatedNumber`)**
   - Menghitung angka dari `0` ke nilai target saat masuk pandang (*expo ease-out*, default `780ms`), lalu beranimasi halus saat nilai berubah (`460ms`).
   - Aktif pada KPI, sub-metrik, indeks kartu `01`–`04`, harga menu, subtotal/total/kembalian kasir, qty & estimasi hari stok, nominal faktur & jurnal debit/kredit SAK EMKM, margin resep, serta tabel laporan & mutasi.
6. **Floating Pill Navigation & Detached Floating Sidebar**
   - **Landing Page**: Header kapsul kaca terpusat (`fixed top-4`, `max-w-4xl rounded-full floating-pill`) dengan indikator pill hover beranimasi (`layoutId="landing-nav-hover-pill"`).
   - **Mobile Topbar**: Kapsul kaca mengambang (`sticky top-3 mx-3 mt-3 rounded-full floating-pill lg:hidden`).
   - **Desktop Sidebar**: Panel kaca mengambang terpisah (`w-64 h-[calc(100vh-2rem)] sticky top-4 ml-4 my-4 rounded-3xl floating-sidebar`) dengan indikator aktif `layoutId="sidebar-active-pill"`.
7. **4-Layer Parallax Scroll Depth**
   - **Lapisan 1 (Seluruh Halaman)**: 3 orb atmosfer di `AtmosphericBackdrop` bergerak dengan kecepatan berbeda (`-78px`, `+96px`, `-118px`) via `useScroll` + `useSpring`.
   - **Lapisan 2 & 3 (Landing Hero)**: Panorama hero (`y: 0%→24%`, `scale: 1→1.11`) dan blok judul/CTA (`y: 0%→76%`, `opacity: 1→0`, `scale: 1→0.88`).
   - **Lapisan 4 (Carousel & Ekosistem Bawah)**: Offset vertikal halus pada panggung kartu 3D (`y: 32→-28`) serta latar & teks bagian Ekosistem (`bgY: -9%→12%`, `bgScale: 1.09→1.0`, `textY: 24→-18`).

---

## 6. Arsitektur Navigasi & Peran (RBAC)

### 5 Grup Menu Sidebar (`PAGE_GROUPS`)
Sidebar memfilter grup otomatis berdasarkan `allowedPages` peran pengguna (grup kosong disembunyikan).

1. **Utama**: `Ringkasan`
2. **Penjualan & Kasir**: `Kasir`, `Riwayat pembayaran`
3. **Stok & Pembelian**: `Daftar stok`, `Saran pembelian` (dengan badge count-up `Menunggu`), `Catatan pembelian`, `Penerimaan & mutasi`
4. **Menu & Pemasaran**: `Takaran menu`, `Pemasaran`
5. **Laporan & Sistem**: `Laporan`, `Aktivitas usaha`, `Pengaturan`

### 4 Peran Simulasi Prototipe (`localStorage`, keluar sesi untuk ganti peran)
Aplikasi berjalan 100% sebagai simulasi lokal di browser tanpa login Google maupun database eksternal. Pengguna mengisi nama tampilan, nama usaha, dan memilih peran pada form simulasi. Data operasional (kasir, stok, faktur, jurnal, kampanye) disimpan di `localStorage` dan tetap utuh saat berpindah peran melalui **Keluar sesi**; halaman **Pengaturan** menyediakan tombol **Muat Data Contoh** (14 hari transaksi F&B) dan **Reset Data Simulasi**.

| Peran | Jabatan | Halaman Awal | Akses Modul |
| --- | --- | --- | --- |
| `owner` | General Manager | `ringkasan` | Penuh (12 modul) |
| `logistik` | Supply Chain Management | `stok` | `stok`, `saran-beli`, `pembelian`, `takaran`, `mutasi` |
| `marketing` | Marketing Executive | `pemasaran` | `pemasaran`, `laporan` |
| `kasir` | Cashier | `kasir` | `kasir`, `riwayat` |

---

## 7. Komponen Data, Grafik & Studio SVG

- **Grafik (`Recharts`)**:
  - `ComposedChart` dual-axis: Batang `#9AA6C0` (Pendapatan) + Garis `#EEF3FA` (Jumlah customer).
  - `BarChart` horizontal: Kontribusi omzet per menu (`#CBD5E7`).
  - Tooltip bergaya Deep Navy glass (`#141622`, border `rgba(255,255,255,0.16)`, radius `12px`).
- **Tab Segmented (`SegmentedTabs`)**: Pill track gelap transparan (`#0B0D16/48`) dengan indikator aktif *ice-white glass* beranimasi `layoutId`.
- **Modal (`SpringModal`)**: Overlay `#05060A/78` blur, panel `rounded-3xl surface`, animasi `SPRING_BOUNCY`, mendukung `Escape`.
- **Studio Grafis SVG Ber-layer (`LayeredSvgStudio`)**: Mendukung rasio `1:1`, `4:3`, `4:5`, `9:16` dengan font `Plus Jakarta Sans, sans-serif`, toggle visibilitas layer, ubah urutan, edit teks & palet warna, simpan di browser (`localStorage`), dan ekspor `.svg`.

---

## 8. Aturan Aksesibilitas & Performa

- **Pointer Gating**: Efek magnet, spotlight, dan tilt 3D hanya aktif pada perangkat `@media (hover: hover) and (pointer: fine)`.
- **Reduced Motion**: Mendukung penuh `prefers-reduced-motion: reduce` (dan `<MotionConfig reducedMotion="user">`) — semua gerak pegas, tilt, parallax, count-up, dan mask reveal diredam otomatis.
- **GPU-First**: Posisi kursor & transformasi digerakkan melalui *CSS custom properties* dan *motion values* (`transform`, `opacity`, `clip-path`) tanpa memicu re-render React pergerakan mouse.
- **Fokus Keyboard**: `:focus-visible` menggunakan outline `2.5px solid #EEF3FA` dengan `outline-offset: 2px`.

---

## 9. Paritas File Standalone (`public/laris.html`)

File single-file offline `public/laris.html` (disalin otomatis ke `dist/laris.html`, ±648 KB) menjaga keselarasan visual & interaksi penuh:
- Tema Deep Navy (`#1C1C28`), Liquid Glass, tipografi `Plus Jakarta Sans`.
- Seluruh **6 gambar ilustrasi** tertanam sebagai data URI `base64` (bekerja 100% tanpa internet).
- Replika vanilla JS untuk **Floating Pill navbar**, **Magnetic Button**, **Spotlight Card**, **3D Tilt Card**, **Scroll Reveal + stagger**, **Count-Up Numbers** (`IntersectionObserver`), dan **4-Layer Parallax Scroll Depth**.
