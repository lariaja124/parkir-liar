const DICT = {
  id: {
    score: 'SKOR', best: 'TERBAIK', queue: 'ANTREAN', rotate: '⟳ PUTAR',
    hint: 'Seret kendaraan dari jalan ke lahan parkir · R / ⟳ untuk memutar',
    tagline: 'Jadi tukang parkir minimarket. Jangan sampai jalanan macet!',
    play: 'MAIN', again: 'MAIN LAGI', loading: 'Memuat...', overTitle: 'JALANAN<br>MACET!',
    parkedCount: 'Kendaraan diparkir:', newBest: '⭐ REKOR BARU! ⭐', loadFail: 'Gagal memuat aset: ',
    park: ['TERUS... TERUS... YAK!', 'KIRI DIKIT!', 'AMAN BOS!', 'MANTAP!', 'SIP, LANJUT!', 'KANAN... KANAN... STOP!'],
    honk: ['TIN TIN!', 'WOY BANG!'], bye: 'DADAH!',
    money: 'UANG', take: 'Setoran hari ini:',
    ngetem: ['NGETEM DULU BANG!', 'KURANG SATU LAGI!', 'KIRI KOSONG, KIRI!'],
    bakso: ['BAKSO! BAKSOOO!', 'TING TING TING!'], becak: ['KRING KRING!', 'MINGGIR DONG!'], truk: ['BARANG DATANG!', 'BONGKAR MUAT BANG!', 'TRUK LEWAT!'],
    panic: ['ADUH ADUH!', 'SABAR BOS!', 'BENTAR YA!', 'WADUH PENUH!'],
    flee: ['WOY! BELUM BAYAR!', 'KABUR LAGI!', 'DUA RIBU DOANG BOS!'],
    faint: 'PINGSAN...',
    playFpp: 'MODE FPP', whistle: 'PELUIT', reverse: 'MUNDUR',
    fppHint: 'WASD jalan · mouse lihat · KLIK KIRI lantai = pilih petak · R = putar arah · SPASI = konfirmasi, SPASI lagi = peluit · klik kanan/Shift = mundur', fppOk: 'PETAK SIAP! TIUP PELUIT (SPASI)', helpTitle: 'CARA MAIN', picked: 'PUTAR ⟳, LALU SERET KE PARKIR', tip: '+TIP Rp500! 😎', caught: '🦺 DICEGAT SATPAM! BAYAR DULU!', helpClose: 'Tab / ! untuk tutup',
    helpClassic: [['Seret', 'Tarik kendaraan dari jalan ke lahan parkir'], ['R', 'Putar kendaraan saat diseret'], ['Seret kosong', 'Putar kamera 360°'], ['Scroll', 'Zoom kamera'], ['Esc', 'Jeda']],
    helpFpp: [['W A S D', 'Jalan'], ['Mouse', 'Menoleh'], ['Klik kiri', 'Pilih petak di lantai'], ['R', 'Putar arah panah'], ['Spasi', 'Konfirmasi petak'], ['Spasi lagi', 'Peluit: kendaraan jalan sendiri ke petak'], ['Shift', 'Kendaraan mundur'], ['Esc', 'Jeda']],
    fppCome: 'PRIIIT! SINI BANG!', fppTerus: 'TERUS... TERUS...', fppBump: 'WADUH NABRAK!', fppToe: 'AWAS KAKI SAYA!',
    tut9: 'Kamu tukang parkirnya! 1) Lihat lantai kosong lalu KLIK KIRI: kotak hijau + panah muncul. 2) R/⟳ = putar arah panah. 3) SPASI = konfirmasi. 4) SPASI lagi = peluit, kendaraan jalan sendiri ke kotak sampai parkir.',
    paused: 'ISTIRAHAT DULU', resume: 'LANJUT', quit: 'KE MENU', ok: 'SIAP!',
    sound: '🔊 Suara', music: '🎵 Musik', vibe: '📳 Getar', loadingPct: 'Memuat... ',
    share: '📤 BAGIKAN SKOR', saved: 'Gambar tersimpan!', cardJam: 'MACET!', cardTicket: 'KARCIS PARKIR', cardParked: 'Kendaraan diparkir', cardCash: 'Setoran', cardBest: 'Rekor', cardRecord: 'REKOR BARU!', cardPaid: 'LUNAS', cardChallenge: 'BISA KALAHIN AKU? 😎',
    shareText: n => `Aku berhasil parkir ${n} kendaraan di PARKIR LIAR sebelum jalanan macet! Bisa kalahin? 🅿️`,
    tut1: '👆 Seret kendaraan dari jalan ke lahan parkir!',
    tut2: '⟳ Bagus! Saat menyeret, tekan PUTAR (atau R) untuk memutar kendaraan.',
    tut3: '⚠️ Antrean di jalan sampai 6 = MACET! Pembeli bayar Rp2.000 — awas ada yang kabur!',
  },
  en: {
    score: 'SCORE', best: 'BEST', queue: 'QUEUE', rotate: '⟳ ROTATE',
    hint: 'Drag vehicles from the road into the lot · R / ⟳ to rotate',
    tagline: 'Be the minimarket parking guy. Don\'t let the street jam up!',
    play: 'PLAY', again: 'PLAY AGAIN', loading: 'Loading...', overTitle: 'TRAFFIC<br>JAM!',
    parkedCount: 'Vehicles parked:', newBest: '⭐ NEW RECORD! ⭐', loadFail: 'Failed to load assets: ',
    park: ['KEEP GOING... KEEP GOING... YAK!', 'LITTLE LEFT!', 'ALL GOOD, BOSS!', 'NICE ONE!', 'PERFECT, NEXT!', 'RIGHT... RIGHT... STOP!'],
    honk: ['HONK HONK!', 'HEY BRO!'], bye: 'BYE BYE!',
    money: 'CASH', take: "Today's cash:",
    ngetem: ['WAITING FOR PASSENGERS!', 'ONE MORE SEAT!', 'NOT FULL YET, BRO!'],
    bakso: ['MEATBALLS! MEATBALLS!', 'TING TING TING!'], becak: ['RING RING!', 'MOVE IT!'], truk: ['DELIVERY!', 'UNLOADING, BRO!', 'TRUCK COMING THROUGH!'],
    panic: ['OH NO NO NO!', 'EASY, BOSS!', 'ONE SEC!', 'IT\'S FULL!'],
    flee: ['HEY! YOU DIDN\'T PAY!', 'NOT AGAIN!', 'IT\'S ONLY 2K, BOSS!'],
    faint: 'FAINTED...',
    playFpp: 'FPP MODE', whistle: 'WHISTLE', reverse: 'REVERSE',
    fppHint: 'WASD walk · mouse look · LEFT-CLICK floor = pick spot · R = rotate · SPACE = confirm, SPACE again = whistle · right-click/Shift = reverse', fppOk: 'SPOT SET! BLOW WHISTLE (SPACE)', helpTitle: 'HOW TO PLAY', picked: 'ROTATE ⟳, THEN DRAG TO PARK', tip: '+TIP Rp500! 😎', caught: '🦺 STOPPED BY SECURITY! PAY UP!', helpClose: 'Tab / ! to close',
    helpClassic: [['Drag', 'Pull vehicles from the road into the lot'], ['R', 'Rotate while dragging'], ['Drag empty', 'Orbit camera 360°'], ['Scroll', 'Zoom camera'], ['Esc', 'Pause']],
    helpFpp: [['W A S D', 'Walk'], ['Mouse', 'Look around'], ['Left click', 'Pick a spot on the floor'], ['R', 'Rotate the arrow'], ['Space', 'Confirm spot'], ['Space again', 'Whistle: vehicle drives itself to the spot'], ['Shift', 'Vehicle reverses'], ['Esc', 'Pause']],
    fppCome: 'TWEET! OVER HERE!', fppTerus: 'KEEP GOING...', fppBump: 'OOPS, CRASH!', fppToe: 'WATCH MY FEET!',
    tut9: 'You ARE the parking guy! 1) Look at an empty floor and LEFT-CLICK: a green box + arrow appear. 2) R/⟳ = rotate the arrow. 3) SPACE = confirm. 4) SPACE again = whistle, the vehicle drives itself into the box.',
    paused: 'TAKING A BREAK', resume: 'RESUME', quit: 'MAIN MENU', ok: 'GOT IT!',
    sound: '🔊 Sound', music: '🎵 Music', vibe: '📳 Vibrate', loadingPct: 'Loading... ',
    share: '📤 SHARE SCORE', saved: 'Image saved!', cardJam: 'JAMMED!', cardTicket: 'PARKING TICKET', cardParked: 'Vehicles parked', cardCash: 'Cash', cardBest: 'Best', cardRecord: 'NEW RECORD!', cardPaid: 'PAID', cardChallenge: 'CAN YOU BEAT ME? 😎',
    shareText: n => `I parked ${n} vehicles in PARKIR LIAR before the street jammed! Can you beat me? 🅿️`,
    tut1: '👆 Drag a vehicle from the road into the parking lot!',
    tut2: '⟳ Nice! While dragging, press ROTATE (or R) to turn the vehicle.',
    tut3: '⚠️ 6 vehicles queued on the road = TRAFFIC JAM! Customers pay Rp2,000 — watch out for runners!',
  },
};

export let lang = localStorage.getItem('parkirliar_lang') || (navigator.language?.startsWith('id') ? 'id' : 'en');
export const t = k => DICT[lang][k];

export function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.innerHTML = t(el.dataset.i18n); });
  const b = document.getElementById('langBtn');
  const label = lang === 'id' ? '🇬🇧 English' : '🇮🇩 Indonesia';
  if (b) b.textContent = label;
  const b2 = document.getElementById('langBtn2'); if (b2) b2.textContent = label;
  document.dispatchEvent(new Event('langchange'));
}
export function toggleLang() {
  lang = lang === 'id' ? 'en' : 'id';
  localStorage.setItem('parkirliar_lang', lang);
  applyLang();
}
