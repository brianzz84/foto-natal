// Antrean foto di HP. Dipakai bersama oleh halaman (app.js) dan service worker (sw.js).
// Aturan utama: foto baru dihapus dari HP setelah Drive membalas dengan ukuran yang sama.
(() => {
  const BERSAMAAN = 2;
  const BATAS_WAKTU = 180000;
  let dbJanji;

  function db() {
    dbJanji ||= new Promise((ok, gagal) => {
      const r = indexedDB.open('foto-natal', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('foto', { keyPath: 'id' });
        r.result.createObjectStore('kv');
      };
      r.onsuccess = () => {
        r.result.onclose = () => { dbJanji = null; };
        ok(r.result);
      };
      r.onerror = () => { dbJanji = null; gagal(r.error); };
    });
    return dbJanji;
  }

  async function tx(toko, mode, kerja) {
    const d = await db();
    return new Promise((ok, gagal) => {
      const t = d.transaction(toko, mode);
      const r = kerja(t.objectStore(toko));
      t.oncomplete = () => ok(r && r.result);
      t.onabort = t.onerror = () => gagal(t.error || (r && r.error));
    });
  }

  const ambil = (k) => tx('kv', 'readonly', (s) => s.get(k));
  const setel = (k, v) => tx('kv', 'readwrite', (s) => s.put(v, k));

  function idBaru() {
    const acak = crypto.getRandomValues(new Uint8Array(12));
    return Date.now().toString(36).padStart(9, '0') +
      Array.from(acak, (n) => (n % 36).toString(36)).join('');
  }

  async function tambah({ blob, jenis, waktu, nama }) {
    const data = await blob.arrayBuffer();
    if (!data.byteLength) throw new Error('Foto kosong');
    await tx('foto', 'readwrite', (s) => s.put({ id: idBaru(), data, jenis, waktu, nama }));
  }

  const semuaId = () => tx('foto', 'readonly', (s) => s.getAllKeys());
  const satu = (id) => tx('foto', 'readonly', (s) => s.get(id));
  const hapus = (id) => tx('foto', 'readwrite', (s) => s.delete(id));

  function base64(data) {
    return new Promise((ok, gagal) => {
      const r = new FileReader();
      r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1));
      r.onerror = () => gagal(r.error);
      r.readAsDataURL(new Blob([data]));
    });
  }

  // text/plain supaya browser tidak mengirim preflight, yang tidak dilayani Apps Script.
  async function panggil(isi) {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), BATAS_WAKTU);
    try {
      const r = await fetch(self.PENERIMA, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(isi),
        signal: c.signal
      });
      const teks = await r.text();
      try { return JSON.parse(teks); } catch { return { ok: false, kode: 'server' }; }
    } catch {
      return { ok: false, kode: 'jaringan' };
    } finally {
      clearTimeout(t);
    }
  }

  async function kirimSatu(id, token) {
    const f = await satu(id);
    if (!f) return 'ok';
    const b = await panggil({
      aksi: 'simpan', token, id: f.id, jenis: f.jenis, waktu: f.waktu,
      nama: f.nama, isi: await base64(f.data)
    });
    if (b.ok && b.ukuran === f.data.byteLength) {
      await hapus(id);
      return 'ok';
    }
    return b.ok ? 'gagal' : b.kode;
  }

  // Mengembalikan '' bila antrean habis, atau kode penyebab berhenti.
  async function jalankan(lapor) {
    if (!self.PENERIMA) return 'belum-siap';
    const token = await ambil('token');
    if (!token) return (await semuaId()).length ? 'pin' : '';
    for (;;) {
      const daftar = await semuaId();
      if (!daftar.length) return '';
      let berhasil = 0, henti = '', terakhir = '';
      const pekerja = async () => {
        while (daftar.length && !henti) {
          const hasil = await kirimSatu(daftar.shift(), token);
          if (hasil === 'ok') { berhasil++; lapor && lapor(); }
          else if (['jaringan', 'pin', 'server'].includes(hasil)) henti = hasil;
          else terakhir = hasil;
        }
      };
      await Promise.all(Array.from({ length: BERSAMAAN }, pekerja));
      if (henti) return henti;
      if (!berhasil) return terakhir;
    }
  }

  let sedang = null;
  function kirim(lapor) {
    sedang ||= (async () => {
      if (!navigator.locks) return jalankan(lapor);
      return navigator.locks.request('kirim-foto', { ifAvailable: true },
        (kunci) => (kunci ? jalankan(lapor) : 'sibuk'));
    })().catch(() => 'gagal').finally(() => { sedang = null; });
    return sedang;
  }

  self.Antrean = { ambil, setel, tambah, semuaId, satu, panggil, kirim };
})();
