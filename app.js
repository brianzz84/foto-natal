(() => {
  const $ = (id) => document.getElementById(id);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const terpasang = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const VERSI = 13; // naikkan bersama VERSI di sw.js
  const UKURAN_MAKS = 30 * 1024 * 1024;

  let nama = '';
  let galeri = '';
  let undanganPasang = null;

  // ---------- Layar ----------
  function layar(id) {
    for (const l of ['awal', 'beranda', 'kamera', 'galeri']) $(l).hidden = l !== id;
    document.documentElement.classList.toggle('memotret', id === 'kamera');
    scrollTo(0, 0);
  }
  function langkah(id) {
    layar('awal');
    for (const l of ['langkah-pasang', 'langkah-masuk', 'langkah-kamera']) $(l).hidden = l !== id;
  }
  let pesanTimer;
  function pesan(teks, lama = 5000) {
    $('pesan').textContent = teks;
    $('pesan').hidden = false;
    clearTimeout(pesanTimer);
    pesanTimer = setTimeout(() => { $('pesan').hidden = true; }, lama);
  }
  function galat(id, teks) {
    $(id).textContent = teks;
    $(id).hidden = !teks;
  }

  // ---------- Pintasan ----------
  let sesudahPasang = () => {};
  function bukaPasang(lanjut) {
    sesudahPasang = lanjut;
    $('pasang-ios').hidden = !ios;
    $('pasang-android').hidden = ios || !undanganPasang;
    $('pasang-manual').hidden = ios || !!undanganPasang;
    langkah('langkah-pasang');
  }
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    undanganPasang = e;
    if (!$('langkah-pasang').hidden) bukaPasang(sesudahPasang);
  });
  $('tombol-pasang').onclick = async () => {
    const u = undanganPasang;
    undanganPasang = null;
    if (u) { u.prompt(); await u.userChoice; }
    sesudahPasang();
  };
  $('lewati-pasang').onclick = () => sesudahPasang();
  $('panduan').onclick = () => bukaPasang(bukaBeranda);

  // ---------- Masuk ----------
  $('langkah-masuk').onsubmit = async (e) => {
    e.preventDefault();
    const n = $('nama').value.trim();
    if (!n) return galat('galat-masuk', 'Isi nama Anda dulu.');
    if (!self.PENERIMA) return galat('galat-masuk', 'Aplikasi belum tersambung ke Google Drive.');
    galat('galat-masuk', '');
    $('tombol-masuk').disabled = true;
    $('tombol-masuk').textContent = 'Menyambungkan…';
    const b = await Antrean.panggil({ aksi: 'masuk', pin: $('pin').value.trim() });
    $('tombol-masuk').disabled = false;
    $('tombol-masuk').textContent = 'Mulai';
    if (!b.ok) {
      // Penerima bisa diatur dengan atau tanpa PIN. Kolomnya baru muncul bila memang diminta.
      if (b.kode === 'pin' && $('kotak-pin').hidden) {
        $('kotak-pin').hidden = false;
        $('pin').focus();
        return galat('galat-masuk', 'Masukkan PIN panitia.');
      }
      return galat('galat-masuk', {
        pin: 'PIN salah. Tanyakan PIN ke sie dokumentasi.',
        terkunci: 'Terlalu banyak PIN salah. Coba lagi 10 menit lagi.',
        jaringan: 'Tidak ada sambungan. Periksa sinyal, lalu coba lagi.',
        'belum-siap': 'PIN belum diatur di penerima foto.'
      }[b.kode] || 'Penerima foto sedang bermasalah. Coba lagi sebentar.');
    }
    nama = n;
    galeri = b.galeri;
    await Antrean.setel('nama', nama);
    await Antrean.setel('galeri', galeri);
    await Antrean.setel('token', b.token);
    $('pin').value = '';
    lihatPin(false);
    navigator.storage?.persist?.().catch(() => {});
    if (await Antrean.ambil('kamera-siap')) bukaBeranda();
    else langkah('langkah-kamera');
  };
  function lihatPin(ya) {
    $('pin').type = ya ? 'text' : 'password';
    $('lihat-pin').textContent = ya ? 'Tutup' : 'Lihat';
    $('lihat-pin').setAttribute('aria-pressed', String(ya));
  }
  $('lihat-pin').onclick = () => lihatPin($('pin').type === 'password');
  function bukaMasuk() {
    lihatPin(false);
    $('kotak-pin').hidden = true;
    $('nama').value = nama;
    galat('galat-masuk', '');
    langkah('langkah-masuk');
  }
  $('ganti').onclick = bukaMasuk;
  $('masuk-lagi').onclick = bukaMasuk;

  // ---------- Izin kamera ----------
  const pesanKamera = (err) => ({
    NotAllowedError: 'Kamera belum diizinkan. Buka pengaturan situs di browser, izinkan Kamera, lalu coba lagi.',
    NotFoundError: 'Kamera tidak ditemukan di perangkat ini.',
    NotReadableError: 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu coba lagi.'
  }[err && err.name] || 'Kamera tidak bisa dibuka. Coba lagi, atau pakai Unggah dari HP.');

  $('tombol-izin').onclick = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true });
      s.getTracks().forEach((t) => t.stop());
      await selesaiIzin();
    } catch (err) { galat('galat-kamera', pesanKamera(err)); }
  };
  async function selesaiIzin() {
    await Antrean.setel('kamera-siap', true);
    if (terpasang || ios) bukaBeranda();
    else bukaPasang(bukaBeranda);
  }
  $('lewati-izin').onclick = selesaiIzin;

  // ---------- Beranda ----------
  const w = (t) => Date.parse(t + ':00+07:00');
  const JADWAL = [
    { judul: 'Rabu, 23 Desember', acara: [
      ['17.00', 'Barang dibawa ke GOR, terop dipasang'],
      ['18.00', 'Makan malam petugas'],
      ['19.00', 'Dekorasi, altar, dan panggung. Ruang dalam GOR baru kosong sekitar 21.00.']] },
    { judul: 'Kamis, 24 Desember', acara: [
      ['08.00', 'Sound system, gua, pohon, dan bunga'],
      ['17.00', 'Makan malam petugas'],
      ['19.00', 'Misa Vigili', true]] },
    { judul: 'Jumat, 25 Desember', acara: [
      ['07.00', 'Makan pagi petugas, latihan koor BIAK'],
      ['08.00', 'Misa Natal, lalu goodie bag BIAK', true],
      ['10.00', 'Bongkar dekorasi dan bersih-bersih']] }
  ];
  function buatJadwal() {
    const el = (t, teks, kelas) => Object.assign(document.createElement(t), { textContent: teks || '', className: kelas || '' });
    for (const h of JADWAL) {
      const d = el('div', '', 'sesi');
      d.append(el('h3', h.judul));
      for (const [jam, apa, misa] of h.acara) d.append(el('span', jam), el('div', apa, misa ? 'misa' : ''));
      $('jadwal').append(d);
    }
  }
  for (const nama of ['jadwal', 'tempat']) {
    const m = $('modal-' + nama);
    $('buka-' + nama).onclick = () => m.showModal();
    m.onclick = (e) => { if (e.target === m || e.target.closest('.tutup')) m.close(); };
  }
  function berikutnya() {
    const kini = Date.now();
    const b = [
      [w('2026-12-23T23:59'), 'Hari ini: persiapan di GOR, mulai 17.00'],
      [w('2026-12-24T19:00'), 'Berikutnya: Misa Vigili, Kamis 24 Des, 19.00'],
      [w('2026-12-24T21:30'), 'Sedang berlangsung: Misa Vigili'],
      [w('2026-12-25T08:00'), 'Berikutnya: Misa Natal, Jumat 25 Des, 08.00'],
      [w('2026-12-25T10:00'), 'Sedang berlangsung: Misa Natal']
    ].find(([sampai]) => kini < sampai);
    $('berikut').textContent = b ? b[1] : 'Terang di Tengah Kegelapan. Selamat Natal!';
  }
  function bukaBeranda() {
    $('nama-saya').textContent = nama;
    $('buka-galeri').href = galeri;
    $('panduan').hidden = terpasang;
    berikutnya();
    layar('beranda');
    muatUlangBilaAman();
    cekFitur();
    segarkan();
    kirim();
  }

  // ---------- Antrean ----------
  let menyimpan = 0;
  let menyiapkan = false;
  let mengirim = false;
  let sebab = '';
  let ulangTimer;
  let jeda = 10000;

  async function segarkan() {
    const n = (await Antrean.semuaId()).length;
    const perluPin = n > 0 && sebab === 'pin';
    let teks = '✓ Semua foto terkirim. Aplikasi boleh ditutup';
    if (menyimpan || menyiapkan) teks = 'Menyimpan foto… jangan tutup aplikasi';
    else if (n && mengirim) teks = `Mengirim ${n} foto… jangan tutup aplikasi`;
    else if (n && sebab === 'jaringan') teks = `${n} foto menunggu sinyal. Foto aman di HP ini`;
    else if (perluPin) teks = `${n} foto belum terkirim karena PIN berubah. Foto aman di HP ini`;
    else if (n) teks = `${n} foto belum terkirim, segera dicoba lagi. Foto aman di HP ini`;
    $('status-teks').textContent = teks;
    $('status').classList.toggle('perlu', n > 0 && !mengirim);
    $('kirim-lagi').hidden = !n || mengirim || perluPin;
    $('masuk-lagi').hidden = !perluPin;
    $('kamera-status').textContent = n ? `${n} antre` : 'Terkirim';
    return n;
  }

  async function kirim() {
    clearTimeout(ulangTimer);
    if (mengirim) return;
    mengirim = true;
    segarkan();
    sebab = await Antrean.kirim(() => { jeda = 10000; segarkan(); });
    mengirim = false;
    const sisa = await segarkan();
    if (sisa && sebab !== 'pin') {
      ulangTimer = setTimeout(kirim, sebab ? jeda : 0);
      if (sebab) jeda = Math.min(jeda * 1.6, 90000);
    }
  }
  $('kirim-lagi').onclick = kirim;
  addEventListener('online', () => { jeda = 10000; kirim(); });

  async function masukkan(foto) {
    await Antrean.tambah({ ...foto, nama });
    segarkan();
    kirim();
    navigator.serviceWorker?.ready.then((r) => r.sync?.register('kirim-foto')).catch(() => {});
  }

  // ---------- Unggah dari HP ----------
  // Waktu asli foto dibaca dari EXIF supaya masuk ke folder sesi yang benar.
  async function waktuExif(berkas) {
    try {
      const v = new DataView(await berkas.slice(0, 131072).arrayBuffer());
      if (v.getUint16(0) !== 0xffd8) return 0;
      let p = 2;
      while (v.getUint16(p) !== 0xffe1 || v.getUint32(p + 4) !== 0x45786966) {
        if (v.getUint8(p) !== 0xff) return 0;
        p += 2 + v.getUint16(p + 2);
      }
      const t = p + 10;
      const le = v.getUint16(t) === 0x4949;
      const cari = (ifd, tag) => {
        const n = v.getUint16(ifd, le);
        for (let i = 0; i < n; i++) {
          const e = ifd + 2 + i * 12;
          if (v.getUint16(e, le) === tag) return v.getUint32(e + 8, le);
        }
        return 0;
      };
      const sub = cari(t + v.getUint32(t + 4, le), 0x8769);
      const isi = sub && cari(t + sub, 0x9003);
      if (!isi) return 0;
      let s = '';
      for (let i = 0; i < 19; i++) s += String.fromCharCode(v.getUint8(t + isi + i));
      const m = s.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/);
      return m ? new Date(m[1], m[2] - 1, m[3], m[4], m[5], m[6]).getTime() || 0 : 0;
    } catch { return 0; }
  }
  const JENIS = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' };

  $('berkas').onchange = async (e) => {
    const daftar = [...e.target.files];
    e.target.value = '';
    let masuk = 0;
    const gagal = [];
    menyiapkan = true;
    for (const [i, f] of daftar.entries()) {
      if (daftar.length > 1) pesan(`Menyiapkan foto ${i + 1} dari ${daftar.length}. Jangan tutup aplikasi.`, 60000);
      const jenis = Object.values(JENIS).includes(f.type) ? f.type : JENIS[f.name.split('.').pop().toLowerCase()];
      if (!jenis || f.size > UKURAN_MAKS) { gagal.push(f.name); continue; }
      try {
        await masukkan({ blob: f, jenis, waktu: await waktuExif(f) || f.lastModified || Date.now() });
        masuk++;
      } catch { gagal.push(f.name); }
    }
    menyiapkan = false;
    segarkan();
    if (gagal.length) pesan(`${masuk} foto masuk antrean. ${gagal.length} tidak bisa: ${gagal.slice(0, 3).join(', ')}. Hanya foto di bawah 30 MB, dan memori HP harus cukup.`, 12000);
    else if (masuk) pesan(`${masuk} foto masuk antrean dan sedang dikirim.`);
  };

  // ---------- Kamera ----------
  let aliran = null;
  let arah = 'environment';
  let sudutHp = null; // hanya Android
  let jagaLayar = null;
  let urutanBuka = 0;
  let pratinjau = '';
  let lepasTimer;

  // Menyembunyikan bilah browser. Harus dipanggil langsung dari ketukan.
  // Tidak didukung Safari iPhone; di sana layar penuh didapat lewat pintasan.
  function layarPenuh() {
    if (terpasang || document.fullscreenElement) return;
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {});
  }

  function hentikanKamera() {
    clearTimeout(lepasTimer);
    urutanBuka++;
    aliran?.getTracks().forEach((t) => t.stop());
    aliran = null;
    $('video').srcObject = null;
    $('jepret').disabled = true;
    jagaMati();
  }
  function jagaMenyala() {
    jagaMati();
    navigator.wakeLock?.request('screen').then((k) => { jagaLayar = k; }).catch(() => {});
  }
  function jagaMati() {
    jagaLayar?.release().catch(() => {});
    jagaLayar = null;
  }

  // ---------- Bingkai 16:9 ----------
  // Ukuran dihitung sendiri: setelah HP diputar, iPhone sempat memberi ukuran layar dan
  // video yang lama, sehingga tata letak CSS saja bisa tertinggal di posisi sebelumnya.
  let putarSampai = 0;
  let putarTimer = [];
  const videoLebar = () => $('video').videoWidth >= $('video').videoHeight;
  function tataKamera() {
    if ($('kamera').hidden) return;
    scrollTo(0, 0);
    const W = innerWidth, H = innerHeight;
    Object.assign($('kamera').style, { width: W + 'px', height: H + 'px' });
    const v = $('video');
    // Selama video belum menyusul arah layar, bingkai sudah memakai arah layar yang baru.
    const lebar = Date.now() < putarSampai || !v.videoWidth ? W > H : videoLebar();
    const rasio = lebar ? 16 / 9 : 9 / 16;
    const w = Math.min(W, H * rasio);
    const h = w / rasio;
    // Saat miring, gambar digeser ke kiri (di luar poni) supaya kolom tombol di kanan lega.
    const aman = parseFloat(getComputedStyle($('kamera')).paddingLeft) || 0;
    const kiri = W > H ? Math.min(aman, W - w) : (W - w) / 2;
    Object.assign(v.style, { width: w + 'px', height: h + 'px', left: kiri + 'px', top: (H - h) / 2 + 'px' });
  }
  function layarBerputar() {
    putarTimer.forEach(clearTimeout);
    putarSampai = Date.now() + 1500;
    putarTimer = [0, 100, 250, 500, 900, 1600].map((ms) => setTimeout(tataKamera, ms));
    putarTimer.push(setTimeout(() => {
      const hpSentuh = navigator.maxTouchPoints > 0;
      if (hpSentuh && !$('kamera').hidden && aliran && videoLebar() !== innerWidth > innerHeight) mulaiKamera();
    }, 1700));
  }
  addEventListener('orientationchange', layarBerputar);
  addEventListener('resize', tataKamera);
  $('video').addEventListener('resize', tataKamera);

  // Dicoba dari yang terbesar. HP yang tidak sanggup 4K memberi resolusi tertingginya sendiri;
  // bila kamera menolak menyala, dicoba ukuran berikutnya.
  const UKURAN_KAMERA = [[3840, 2160], [2560, 1440], [1280, 720]];
  let ukuranMulai = navigator.deviceMemory < 4 ? 1 : 0; // hanya dilaporkan Android
  async function bukaAliran() {
    for (let i = ukuranMulai; ; i++) {
      const [width, height] = UKURAN_KAMERA[i];
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: arah }, width: { ideal: width }, height: { ideal: height } }
        });
        ukuranMulai = i;
        return s;
      } catch (err) {
        if (['NotAllowedError', 'NotFoundError'].includes(err.name) || i === UKURAN_KAMERA.length - 1) throw err;
      }
    }
  }
  // Foto 4K butuh sekitar 33 MB memori saat diproses, jadi yang bersamaan dibatasi.
  const antreMaks = () => ($('video').videoWidth * $('video').videoHeight > 5e6 ? 2 : 4);

  async function mulaiKamera() {
    hentikanKamera();
    const urutan = urutanBuka;
    $('kamera-galat').hidden = true;
    try {
      const s = await bukaAliran();
      if (urutan !== urutanBuka) return s.getTracks().forEach((t) => t.stop());
      aliran = s;
      const v = $('video');
      v.srcObject = s;
      await v.play();
      tataKamera();
      const jalur = s.getVideoTracks()[0];
      jalur.onended = () => { if (!document.hidden && !$('kamera').hidden) mulaiKamera(); };
      v.classList.toggle('depan', jalur.getSettings().facingMode === 'user');
      siapkanAlat(jalur);
      $('jepret').disabled = false;
      jagaMenyala();
    } catch (err) {
      if (urutan !== urutanBuka) return;
      $('kamera-galat').firstElementChild.textContent = pesanKamera(err);
      $('kamera-galat').hidden = false;
    }
  }

  function siapkanAlat(jalur) {
    const bisa = jalur.getCapabilities?.() || {};
    $('senter').hidden = !bisa.torch;
    $('senter').setAttribute('aria-pressed', 'false');
    const z = $('zoom');
    z.replaceChildren();
    const pilihan = bisa.zoom ? [1, 2, 3, 5].filter((n) => n >= bisa.zoom.min && n <= bisa.zoom.max) : [];
    z.hidden = pilihan.length < 2;
    for (const n of pilihan) {
      const b = document.createElement('button');
      b.textContent = n + '×';
      b.setAttribute('aria-pressed', String(n === 1));
      b.onclick = async () => {
        try {
          await jalur.applyConstraints({ advanced: [{ zoom: n }] });
          for (const x of z.children) x.setAttribute('aria-pressed', String(x === b));
        } catch { /* kamera menolak zoom */ }
      };
      z.append(b);
    }
  }
  $('senter').onclick = async () => {
    const nyala = $('senter').getAttribute('aria-pressed') !== 'true';
    try {
      await aliran.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: nyala }] });
      $('senter').setAttribute('aria-pressed', String(nyala));
    } catch { /* tidak didukung */ }
  };

  // ---------- Kecerahan ----------
  let terang = 1;
  function aturTerang(n) {
    terang = n;
    $('geser-terang').value = n;
    $('video').style.filter = n === 1 ? '' : `brightness(${n})`;
    $('buka-terang').setAttribute('aria-pressed', String(n !== 1));
  }
  $('geser-terang').oninput = (e) => aturTerang(Number(e.target.value));
  $('normal-terang').onclick = () => aturTerang(1);
  $('buka-terang').onclick = () => {
    $('terang').hidden = !$('terang').hidden;
    $('buka-terang').setAttribute('aria-expanded', String(!$('terang').hidden));
  };
  // Safari tidak mendukung filter pada kanvas, jadi hasil yang sama dengan brightness()
  // dibuat dengan menumpuk gambar pada dirinya sendiri, atau dengan lapisan hitam.
  function terangkan(k, c, n) {
    if (n === 1) return;
    c.save();
    try {
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (n > 1) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.min(n - 1, 1);
        c.drawImage(k, 0, 0);
      } else {
        c.globalAlpha = 1 - n;
        c.fillStyle = '#000';
        c.fillRect(0, 0, k.width, k.height);
      }
    } catch { /* foto asli tetap dipakai */ }
    c.restore();
  }

  // HP dimiringkan sementara rotasi layar terkunci: foto ditegakkan memakai sensor.
  if (!ios) {
    addEventListener('devicemotion', (e) => {
      const g = e.accelerationIncludingGravity;
      if (!g || g.x === null || Math.hypot(g.x, g.y) < 5) return;
      if (Math.abs(g.x) > Math.abs(g.y) * 1.5) sudutHp = g.x > 0 ? 90 : 270;
      else if (Math.abs(g.y) > Math.abs(g.x) * 1.5) sudutHp = g.y > 0 ? 0 : 180;
    });
  }
  function putaran() {
    if (sudutHp === null) return 0;
    const beda = (sudutHp - (screen.orientation?.angle || 0) + 360) % 360;
    return beda === 180 ? 0 : beda;
  }

  $('jepret').onclick = async () => {
    const v = $('video');
    if (!v.videoWidth || menyimpan >= antreMaks()) return;
    layarPenuh();
    const waktu = Date.now();
    const kilat = $('kilat');
    kilat.classList.remove('nyala');
    void kilat.offsetWidth;
    kilat.classList.add('nyala');
    navigator.vibrate?.(25);
    menyimpan++;
    $('jepret').disabled = menyimpan >= antreMaks();
    const k = document.createElement('canvas');
    try {
      const p = putaran();
      const miring = p === 90 || p === 270;
      // Dipotong 16:9 persis seperti yang terlihat di layar.
      const rasio = videoLebar() ? 16 / 9 : 9 / 16;
      const pw = Math.round(Math.min(v.videoWidth, v.videoHeight * rasio));
      const ph = Math.round(Math.min(v.videoHeight, v.videoWidth / rasio));
      k.width = miring ? ph : pw;
      k.height = miring ? pw : ph;
      const c = k.getContext('2d');
      c.translate(k.width / 2, k.height / 2);
      c.rotate(-p * Math.PI / 180);
      c.drawImage(v, -v.videoWidth / 2, -v.videoHeight / 2);
      terangkan(k, c, terang);
      const blob = await new Promise((ok) => k.toBlob(ok, 'image/jpeg', 0.9));
      if (!blob) throw new Error('Foto kosong');
      await masukkan({ blob, jenis: 'image/jpeg', waktu });
      const kecil = document.createElement('canvas');
      kecil.width = kecil.height = 112;
      const s = Math.min(k.width, k.height);
      kecil.getContext('2d').drawImage(k, (k.width - s) / 2, (k.height - s) / 2, s, s, 0, 0, 112, 112);
      pratinjau = kecil.toDataURL('image/jpeg', 0.7);
      $('terakhir').style.backgroundImage = `url(${pratinjau})`;
    } catch {
      pesan('Foto terakhir TIDAK tersimpan. Memori HP mungkin penuh. Pakai kamera bawaan dulu.', 10000);
    } finally {
      k.width = k.height = 0; // iPhone membatasi memori kanvas
      menyimpan--;
      segarkan();
      $('jepret').disabled = !aliran || menyimpan >= antreMaks();
    }
  };

  $('buka-kamera').onclick = () => {
    history.pushState({ kamera: true }, '');
    bukaKamera();
  };
  $('galeri-kamera').onclick = () => {
    muatKe++;
    history.replaceState({ kamera: true }, '');
    bukaKamera();
  };
  function bukaKamera() {
    layarPenuh();
    layar('kamera');
    tataKamera();
    segarkan();
    lanjutkanKamera();
  }
  // iPhone bisa bertanya izin lagi setiap kamera dibuka ulang, jadi aliran yang masih hidup dipakai lagi.
  function lanjutkanKamera() {
    clearTimeout(lepasTimer);
    const jalur = aliran?.getVideoTracks()[0];
    if (!jalur || jalur.readyState !== 'live') return mulaiKamera();
    jagaMenyala();
    tataKamera();
    $('video').play().catch(() => {});
    setTimeout(() => {
      if (jalur.muted && !document.hidden && !$('kamera').hidden && aliran?.getVideoTracks()[0] === jalur) mulaiKamera();
    }, 2000);
  }
  function lepasKamera() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    jagaMati();
    if (ios) lepasTimer = setTimeout(hentikanKamera, 180000);
    else hentikanKamera();
  }
  $('tutup-kamera').onclick = () => history.back();
  addEventListener('popstate', () => {
    if (!$('besar').hidden) return tutupBesar();
    if (!$('kamera').hidden) lepasKamera();
    if (!$('kamera').hidden || !$('galeri').hidden) bukaBeranda();
  });
  $('balik').onclick = () => {
    arah = arah === 'environment' ? 'user' : 'environment';
    mulaiKamera();
  };
  $('coba-kamera').onclick = mulaiKamera;

  // ---------- Galeri ----------
  // Daftar foto hanya diberikan penerima setelah token PIN diperiksa. Gambarnya dimuat
  // langsung dari Google, sehingga galeri tidak menghambat pengiriman foto.
  const SESI = [['2026-12-23', 'Persiapan'], ['2026-12-24', 'Vigili'], ['2026-12-25', 'Natal'], ['lain', 'Lainnya']];
  const gambar = (id, lebar) => [
    `https://lh3.googleusercontent.com/d/${id}=w${lebar}`,
    `https://drive.google.com/thumbnail?id=${id}&sz=w${lebar}`
  ];
  let adaGaleri = false;
  let sesiIni = '';
  let fotoSesi = [];
  let alamatLokal = [];
  let muatKe = 0;

  async function cekFitur() {
    adaGaleri = !!(await Antrean.ambil('galeri-aplikasi'));
    if (adaGaleri || !self.PENERIMA) return;
    try {
      const b = await (await fetch(self.PENERIMA)).json();
      if (b.fitur?.includes('galeri')) {
        adaGaleri = true;
        await Antrean.setel('galeri-aplikasi', true);
      }
    } catch { /* dicoba lagi saat beranda dibuka berikutnya */ }
  }

  // Bila alamat pertama gagal, coba alamat kedua, lalu tandai.
  function pasangGambar(img, id, lebar) {
    const sumber = gambar(id, lebar);
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => {
      if (sumber.length) img.src = sumber.shift();
      else { img.onerror = null; img.parentElement?.classList.add('gagal'); }
    };
    img.src = sumber.shift();
  }

  // Nama berkas: "2026-12-24 19.05.01 Nama Pemotret kode.jpg"
  function uraikan(judul) {
    const m = judul.match(/^(\d{4})-(\d\d)-(\d\d) (\d\d)\.(\d\d)\.\d\d (.+) [a-z0-9]{12}\.\w+$/);
    return m ? { siapa: m[6], kapan: `${Number(m[3])} Des, ${m[4]}.${m[5]}` } : { siapa: judul, kapan: '' };
  }

  function sesiSekarang() {
    const hari = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10); // WIB, ganti hari pukul 04.00
    return hari <= '2026-12-23' ? '2026-12-23' : hari >= '2026-12-25' ? '2026-12-25' : hari;
  }

  function bukaGaleri() {
    layar('galeri');
    $('galeri-drive').href = galeri;
    $('galeri-drive').hidden = !galeri;
    pilihSesi(sesiSekarang());
  }

  async function pilihSesi(sesi) {
    sesiIni = sesi;
    $('gulir').scrollTop = 0;
    const ke = ++muatKe;
    $('sesi').replaceChildren(...SESI.map(([k, n]) => {
      const b = document.createElement('button');
      b.textContent = n;
      b.setAttribute('aria-pressed', String(k === sesi));
      b.onclick = () => pilihSesi(k);
      return b;
    }));
    const lama = (await Antrean.ambil('daftar-' + sesi)) || [];
    if (ke !== muatKe) return;
    await tampilkan(lama, ke);
    if (ke !== muatKe) return;
    $('galeri-status').textContent = lama.length ? `${lama.length} foto. Memeriksa yang baru…` : 'Memuat foto…';
    const b = await Antrean.panggil({ aksi: 'daftar', sesi, token: await Antrean.ambil('token') });
    if (ke !== muatKe) return;
    if (!b.ok) {
      $('galeri-status').textContent = b.kode === 'pin' ? 'PIN sudah berubah. Kembali ke home, lalu tekan Ganti.'
        : (lama.length ? `${lama.length} foto tersimpan di daftar terakhir. ` : '') + 'Foto terbaru belum bisa dimuat. Periksa sinyal.';
      return;
    }
    const foto = b.foto.filter(([, n]) => /\.(jpg|png|webp|heic|heif)$/.test(n));
    await Antrean.setel('daftar-' + sesi, foto);
    if (ke !== muatKe) return;
    if (JSON.stringify(foto) !== JSON.stringify(lama)) await tampilkan(foto, ke);
    if (ke !== muatKe) return;
    $('galeri-status').textContent = foto.length ? `${foto.length} foto dari semua panitia` : 'Belum ada foto di sesi ini.';
  }

  async function tampilkan(foto, ke) {
    const antre = sesiIni === sesiSekarang() ? (await Antrean.semuaId()).slice(-6).reverse() : [];
    const lokal = [];
    for (const id of antre) {
      const f = await Antrean.satu(id);
      if (f) lokal.push(URL.createObjectURL(new Blob([f.data], { type: f.jenis })));
    }
    if (ke !== muatKe) return lokal.forEach((u) => URL.revokeObjectURL(u));
    alamatLokal.forEach((u) => URL.revokeObjectURL(u));
    alamatLokal = lokal;
    fotoSesi = foto;
    const kotak = [];
    for (const u of lokal) {
      const b = document.createElement('button');
      b.className = 'antre';
      b.disabled = true;
      const img = new Image();
      img.alt = 'Foto yang belum terkirim';
      img.src = u;
      b.append(img);
      kotak.push(b);
    }
    foto.forEach(([id, judul], i) => {
      const b = document.createElement('button');
      const img = new Image();
      const { siapa, kapan } = uraikan(judul);
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = `Foto oleh ${siapa}, ${kapan}`;
      b.append(img);
      b.onclick = () => bukaBesar(i);
      kotak.push(b);
      pasangGambar(img, id, 320);
    });
    $('kisi').replaceChildren(...kotak);
  }

  // Foto besar: geser kiri-kanan. Hanya foto di sekitar yang dimuat, supaya hemat memori dan kuota.
  let indeks = -1;
  function bukaBesar(i) {
    history.pushState({ besar: true }, '');
    $('besar').hidden = false;
    document.documentElement.classList.add('melihat');
    $('geser').replaceChildren(...fotoSesi.map(() => document.createElement('div')));
    indeks = -1;
    $('geser').scrollLeft = i * $('geser').clientWidth;
    keFoto(i);
  }
  function keFoto(i) {
    if (i === indeks || !fotoSesi[i]) return;
    indeks = i;
    [...$('geser').children].forEach((d, n) => {
      const dekat = Math.abs(n - i) <= 1;
      if (!dekat) { d.className = ''; d.replaceChildren(); return; }
      if (d.firstChild) return;
      const img = new Image();
      img.alt = '';
      img.style.backgroundImage = `url(${gambar(fotoSesi[n][0], 320)[0]})`;
      d.append(img);
      pasangGambar(img, fotoSesi[n][0], 1600);
    });
    const { siapa, kapan } = uraikan(fotoSesi[i][1]);
    $('keterangan').textContent = [siapa, kapan].filter(Boolean).join(' · ');
    $('besar-drive').href = `https://drive.google.com/file/d/${fotoSesi[i][0]}/view`;
  }
  $('geser').addEventListener('scroll', () => {
    if (!memutarBesar) keFoto(Math.round($('geser').scrollLeft / $('geser').clientWidth));
  }, { passive: true });
  // Saat HP diputar, lebar berubah; tetap di foto yang sama.
  let memutarBesar = 0;
  addEventListener('resize', () => {
    if ($('besar').hidden) return;
    clearTimeout(memutarBesar);
    $('geser').scrollLeft = indeks * $('geser').clientWidth;
    memutarBesar = setTimeout(() => {
      $('geser').scrollLeft = indeks * $('geser').clientWidth;
      requestAnimationFrame(() => { memutarBesar = 0; });
    }, 300);
  });
  function tutupBesar() {
    $('besar').hidden = true;
    $('geser').replaceChildren();
    document.documentElement.classList.remove('melihat');
  }

  $('buka-galeri').onclick = (e) => {
    if (!adaGaleri && galeri) return; // penerima lama: tautan membuka Google Drive
    if (!adaGaleri) {
      e.preventDefault();
      cekFitur();
      return pesan('Galeri sedang disiapkan. Coba lagi beberapa detik lagi.');
    }
    e.preventDefault();
    history.pushState({ galeri: true }, '');
    bukaGaleri();
  };
  $('terakhir').onclick = () => {
    if (!adaGaleri) return;
    history.replaceState({ galeri: true }, '');
    lepasKamera();
    bukaGaleri();
  };
  $('tutup-galeri').onclick = () => history.back();
  $('tutup-besar').onclick = () => history.back();

  document.addEventListener('visibilitychange', () => {
    const diKamera = !$('kamera').hidden;
    if (document.hidden) {
      if (diKamera && !ios) hentikanKamera();
      return;
    }
    if (diKamera) lanjutkanKamera();
    berikutnya();
    if (nama) { jeda = 10000; kirim(); }
  });

  // ---------- Pembaruan ----------
  // Versi baru langsung dipakai, tetapi tidak saat sedang memotret, mengisi nama, atau menyimpan foto.
  let adaVersiBaru = false;
  function muatUlangBilaAman() {
    if (adaVersiBaru && !$('beranda').hidden && !menyimpan && !menyiapkan && !document.querySelector('dialog[open]')) location.reload();
  }
  function pasangPembaruan() {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    const sudahAda = !!sw.controller;
    sw.addEventListener('controllerchange', () => {
      if (!sudahAda) return;
      adaVersiBaru = true;
      muatUlangBilaAman();
    });
    sw.register('sw.js', { updateViaCache: 'none' }).then((r) => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
    }).catch(() => {});
  }

  // ---------- Mulai ----------
  buatJadwal();
  $('versi').textContent = VERSI;
  pasangPembaruan();
  (async () => {
    try {
      nama = (await Antrean.ambil('nama')) || '';
      galeri = (await Antrean.ambil('galeri')) || '';
      const token = await Antrean.ambil('token');
      if (nama && token) return bukaBeranda();
    } catch {
      pesan('Penyimpanan HP tidak bisa dipakai. Jangan buka dalam mode samaran (incognito).', 30000);
    }
    // Di iPhone, data Safari terpisah dari aplikasi di layar utama, jadi pintasan dipasang sebelum masuk.
    if (ios && !terpasang) bukaPasang(bukaMasuk);
    else bukaMasuk();
  })();
})();
