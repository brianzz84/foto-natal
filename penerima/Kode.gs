/**
 * Penerima foto panitia Natal Stasi St. Agustinus 2026.
 * Dipasang di script.google.com pada akun pemilik folder Drive.
 *
 * PIN kosong berarti panitia cukup mengisi nama. Untuk memakai PIN lagi, isi minimal
 * 6 angka di antara tanda kutip, lalu pasang sebagai versi baru.
 * PIN dan ID folder asli hanya ditulis di script.google.com, jangan di GitHub.
 */
const PIN = '';
const FOLDER_ID = 'GANTI_ID_FOLDER';

const ZONA = 'Asia/Jakarta';
const UKURAN_MAKS = 30 * 1024 * 1024;
const SALAH_MAKS = 40; // percobaan PIN salah per 10 menit
const EKSTENSI = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'image/heic': 'heic', 'image/heif': 'heif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov'
};

const SESI = {
  '2026-12-23': '1. Persiapan, 23 Des',
  '2026-12-24': '2. Misa Vigili, 24 Des',
  '2026-12-25': '3. Misa Natal, 25 Des'
};
const LAINNYA = 'Lainnya';

/** Jalankan sekali dari editor. Menguji izin tulis dan menyiapkan folder. */
function siapkan() {
  if (!pinSiap_()) throw new Error('PIN di baris atas harus kosong atau minimal 6 angka.');
  rahasia_();
  const folder = DriveApp.getFolderById(FOLDER_ID);
  ['23', '24', '25'].forEach(function (t) {
    folderSesi_(new Date('2026-12-' + t + 'T12:00:00+07:00'));
  });
  Logger.log('SIAP. Foto akan masuk ke folder "' + folder.getName() + '".');
}

function doGet() {
  return balas_({ ok: true, layanan: 'foto-natal', fitur: ['galeri', 'video'], siap: pinSiap_() });
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.aksi === 'masuk') return balas_(masuk_(d));
    if (!tokenBenar_(d.token)) return balas_({ ok: false, kode: 'pin' });
    if (d.aksi === 'simpan') return balas_(simpan_(d));
    if (d.aksi === 'daftar') return balas_(daftar_(d));
    return balas_({ ok: false, kode: 'aksi' });
  } catch (err) {
    console.error(err);
    return balas_({ ok: false, kode: 'gagal', pesan: String(err && err.message || err) });
  }
}

function masuk_(d) {
  if (!pinSiap_()) return { ok: false, kode: 'belum-siap' };
  if (!PIN) return { ok: true, token: token_(), galeri: tautanFolder_() };
  const cache = CacheService.getScriptCache();
  const salah = Number(cache.get('salah') || 0);
  if (salah >= SALAH_MAKS) return { ok: false, kode: 'terkunci' };
  if (String(d.pin || '').trim() !== PIN) {
    cache.put('salah', String(salah + 1), 600);
    return { ok: false, kode: 'pin' };
  }
  return {
    ok: true,
    token: token_(),
    galeri: tautanFolder_()
  };
}

/** Tautan folder tidak dibagikan selama pemegang tautan masih bisa mengedit atau menghapus isinya. */
function tautanFolder_() {
  const izin = DriveApp.getFolderById(FOLDER_ID).getSharingPermission();
  return izin === DriveApp.Permission.EDIT ? '' : 'https://drive.google.com/drive/folders/' + FOLDER_ID;
}

/**
 * Menyimpan satu foto atau video. Aman dikirim ulang: id yang sama tidak membuat
 * berkas ganda. "ukuran" pada balasan adalah ukuran nyata di Drive.
 */
function simpan_(d) {
  const id = String(d.id || '');
  if (!/^[a-z0-9]{12,40}$/.test(id)) return { ok: false, kode: 'data' };
  const jenis = String(d.jenis || '');
  if (!EKSTENSI[jenis]) return { ok: false, kode: 'jenis' };
  const isi = String(d.isi || '');
  if (!isi || isi.length * 0.75 > UKURAN_MAKS) return { ok: false, kode: 'ukuran' };

  const waktu = new Date(Number(d.waktu));
  if (isNaN(waktu.getTime())) return { ok: false, kode: 'data' };

  const cache = CacheService.getScriptCache();
  const kunci = 'f_' + id;
  // Kunci singkat agar dua kiriman dengan id sama tidak berjalan bersamaan.
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (cache.get(kunci)) return { ok: false, kode: 'tunggu' };
    cache.put(kunci, '1', 420);
  } finally {
    lock.releaseLock();
  }

  try {
    const nama = String(d.nama || '').replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 40) || 'Tanpa nama';
    const judul = Utilities.formatDate(waktu, ZONA, 'yyyy-MM-dd HH.mm.ss') +
      ' ' + nama + ' ' + id.slice(-12) + '.' + EKSTENSI[jenis];
    const folder = folderSesi_(waktu);

    const ada = folder.getFilesByName(judul);
    if (ada.hasNext()) return { ok: true, ukuran: ada.next().getSize() };

    const blob = Utilities.newBlob(Utilities.base64Decode(isi), jenis, judul);
    const berkas = folder.createFile(blob);
    cache.remove('daftar_' + namaSesi_(waktu));
    return { ok: true, ukuran: berkas.getSize() };
  } finally {
    cache.remove(kunci);
  }
}

/**
 * Daftar foto satu sesi untuk galeri: [id berkas, nama berkas], terbaru dulu.
 * Disimpan sebentar supaya banyak panitia yang membuka galeri tidak membebani pengiriman foto.
 */
function daftar_(d) {
  const nama = SESI[d.sesi] || LAINNYA;
  const cache = CacheService.getScriptCache();
  const kunci = 'daftar_' + nama;
  const simpanan = cache.get(kunci);
  if (simpanan) return { ok: true, foto: JSON.parse(simpanan) };

  const foto = [];
  const folder = DriveApp.getFolderById(FOLDER_ID).getFoldersByName(nama);
  if (folder.hasNext()) {
    const isi = folder.next().getFiles();
    while (isi.hasNext()) {
      const f = isi.next();
      foto.push([f.getId(), f.getName()]);
    }
  }
  foto.sort(function (a, b) { return a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0; });
  try {
    cache.put(kunci, JSON.stringify(foto), 60);
  } catch (err) { /* lebih dari 100 KB, tidak disimpan */ }
  return { ok: true, foto: foto };
}

/** Foto lewat tengah malam sampai pukul 04.00 ikut sesi hari sebelumnya. */
function namaSesi_(waktu) {
  const geser = new Date(waktu.getTime() - 4 * 3600 * 1000);
  const hari = Utilities.formatDate(geser, ZONA, 'yyyy-MM-dd');
  return SESI[hari] || LAINNYA;
}

function folderSesi_(waktu) {
  const nama = namaSesi_(waktu);
  const props = PropertiesService.getScriptProperties();
  const kunci = 'folder_' + FOLDER_ID + '_' + nama;
  const tersimpan = props.getProperty(kunci);
  if (tersimpan) {
    try {
      const f = DriveApp.getFolderById(tersimpan);
      if (!f.isTrashed()) return f;
    } catch (err) { /* folder dihapus, buat lagi */ }
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const induk = DriveApp.getFolderById(FOLDER_ID);
    const ada = induk.getFoldersByName(nama);
    const folder = ada.hasNext() ? ada.next() : induk.createFolder(nama);
    props.setProperty(kunci, folder.getId());
    return folder;
  } finally {
    lock.releaseLock();
  }
}

function pinSiap_() { return PIN === '' || /^\d{6,}$/.test(PIN); }

function rahasia_() {
  const props = PropertiesService.getScriptProperties();
  let r = props.getProperty('RAHASIA');
  if (!r) {
    r = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('RAHASIA', r);
  }
  return r;
}

/** Token berubah bila PIN diganti, sehingga PIN lama langsung tidak berlaku. */
function token_() {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(PIN || 'tanpa-pin', rahasia_()));
}

function tokenBenar_(t) { return pinSiap_() && (!PIN || String(t || '') === token_()); }

function balas_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
