/* LingoLokal: Multi-Language CSV (10 Languages, 500 Words) -> Schema 1.0 JSON & Bundler */
const fs = require('fs');
const vm = require('vm');

const CSV_PATH = process.argv[2] || 'd:/DNLD/kamus_gabungan_10_bahasa.csv';
const OUT_JSON = 'C:/Users/HP/.gemini/antigravity/scratch/lingolokal/data/imports/paket_kamus_10_bahasa.json';
const EXTRA_PACKS_JS = 'C:/Users/HP/.gemini/antigravity/scratch/lingolokal/data/extra-packs.js';

const LANG_META = {
  ja: { code: 'ja', name_id: 'Jepang', name_native: '日本語', tts_lang: 'ja-JP', roadmap_levels: ['A0', 'N5', 'N4', 'N3', 'N2', 'N1'] },
  ko: { code: 'ko', name_id: 'Korea', name_native: '한국어', tts_lang: 'ko-KR', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  zh: { code: 'zh', name_id: 'Mandarin', name_native: '中文', tts_lang: 'zh-CN', roadmap_levels: ['A0', 'HSK1', 'HSK2', 'HSK3', 'HSK4', 'HSK5', 'HSK6'] },
  de: { code: 'de', name_id: 'Jerman', name_native: 'Deutsch', tts_lang: 'de-DE', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  ar: { code: 'ar', name_id: 'Arab', name_native: 'العربية', tts_lang: 'ar-SA', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  es: { code: 'es', name_id: 'Spanyol', name_native: 'Español', tts_lang: 'es-ES', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  fr: { code: 'fr', name_id: 'Prancis', name_native: 'Français', tts_lang: 'fr-FR', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  nl: { code: 'nl', name_id: 'Belanda', name_native: 'Nederlands', tts_lang: 'nl-NL', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  ru: { code: 'ru', name_id: 'Rusia', name_native: 'Русский', tts_lang: 'ru-RU', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  th: { code: 'th', name_id: 'Thailand', name_native: 'ภาษาไทย', tts_lang: 'th-TH', roadmap_levels: ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] }
};

// Indonesian translations for all 500 example sentences, keyed by `${code}|${lemma}`
const EXAMPLE_ID_MAP = {
  // JA (50)
  'ja|私': 'Saya adalah mahasiswa.',
  'ja|人': 'Orang itu sangat ramah.',
  'ja|友達': 'Saya menonton film bersama teman.',
  'ja|家族': 'Keluarga saya terdiri dari empat orang.',
  'ja|名前': 'Siapa nama Anda?',
  'ja|今日': 'Hari ini cuacanya bagus, ya.',
  'ja|明日': 'Besok saya bangun pukul tujuh.',
  'ja|昨日': 'Kemarin saya makan ramen.',
  'ja|時間': 'Saya tidak punya waktu.',
  'ja|毎日': 'Setiap hari saya belajar dua puluh menit.',
  'ja|食べる': 'Saya makan sarapan.',
  'ja|飲む': 'Saya minum teh dingin.',
  'ja|行く': 'Akhir pekan ini saya pergi ke Kyoto.',
  'ja|見る': 'Saya suka menonton anime.',
  'ja|買う': 'Saya membeli oleh-oleh di stasiun.',
  'ja|駅': 'Stasiun dekat dari sini.',
  'ja|電車': 'Saya pergi ke kantor naik kereta listrik.',
  'ja|水': 'Tolong beri saya air putih.',
  'ja|店': 'Kedai ini murah dan enak.',
  'ja|道': 'Silakan jalan lurus menyusuri jalan ini.',
  'ja|準備': 'Persiapan perjalanan sudah selesai.',
  'ja|約束': 'Saya menepati janji dengan teman.',
  'ja|連絡': 'Tolong hubungi saya begitu sampai.',
  'ja|説明': 'Terima kasih atas penjelasan yang mudah dipahami.',
  'ja|経験': 'Itu menjadi pengalaman yang baik.',
  'ja|習慣': 'Saya ingin membangun kebiasaan bangun pagi.',
  'ja|予約': 'Saya sudah memesan hotel sebelumnya.',
  'ja|間に合う': 'Kalau bergegas, kita sempat mengejar bus.',
  'ja|安心': 'Saya lega karena tiba dengan selamat.',
  'ja|特別': 'Hari ini adalah hari yang spesial.',
  'ja|影響': 'Musik memberi pengaruh pada suasana hati.',
  'ja|誤解': 'Mari bicara untuk meluruskan salah paham.',
  'ja|余裕': 'Saya berangkat dengan waktu yang longgar.',
  'ja|きっかけ': 'Wisata adalah awal mula saya belajar bahasa.',
  'ja|表現': 'Saya ingin menghafal ungkapan yang natural.',
  'ja|目的': 'Memperjelas tujuan belajar sangat penting.',
  'ja|確認': 'Saya sudah mengecek isi surelnya.',
  'ja|解決': 'Masalahnya berhasil diselesaikan dengan lancar.',
  'ja|印象': 'Kesan pertamanya sangat baik.',
  'ja|結果': 'Hasil dari kerja keras telah terlihat.',
  'ja|改善': 'Kami meningkatkan efisiensi kerja secara berkelanjutan.',
  'ja|検討': 'Kami akan meninjaunya di internal perusahaan.',
  'ja|把握': 'Memahami situasi saat ini secara akurat.',
  'ja|傾向': 'Akhir-akhir ini kecenderungan tersebut semakin menguat.',
  'ja|維持': 'Mempertahankan catatan belajar harian secara beruntun.',
  'ja|不可欠': 'Latihan dasar adalah hal yang mutlak diperlukan.',
  'ja|顕著': 'Pertumbuhan yang mencolok dapat terlihat.',
  'ja|示唆': 'Hal ini menyiratkan poin yang penting.',
  'ja|網羅': 'Bahan ajar yang mencakup tata bahasa dasar secara menyeluruh.',
  'ja|齟齬': 'Mencegah ketidaksesuaian pemahaman.',

  // KO (50)
  'ko|저': 'Saya adalah mahasiswa.',
  'ko|사람': 'Saya bertemu orang yang baik.',
  'ko|친구': 'Saya pergi ke kafe bersama teman.',
  'ko|가족': 'Saya makan malam bersama keluarga.',
  'ko|이름': 'Siapa nama Anda?',
  'ko|오늘': 'Hari ini cuacanya bagus.',
  'ko|내일': 'Sampai ketemu besok pagi.',
  'ko|어제': 'Kemarin saya menonton film.',
  'ko|시간': 'Apakah kamu ada waktu akhir pekan ini?',
  'ko|매일': 'Setiap hari saya belajar bahasa Korea.',
  'ko|먹다': 'Saya makan siang dengan nikmat.',
  'ko|마시다': 'Saya minum es kopi.',
  'ko|가다': 'Saya ingin pergi berwisata ke Seoul.',
  'ko|보다': 'Saya sering menonton drama Korea.',
  'ko|사다': 'Saya membeli buah di pasar.',
  'ko|지하철': 'Kereta bawah tanah paling cepat.',
  'ko|식당': 'Ada restoran enak di dekat sini.',
  'ko|물': 'Tolong beri saya air.',
  'ko|가격': 'Harganya sangat masuk akal.',
  'ko|길': 'Silakan jalan lurus menyusuri jalan ini.',
  'ko|준비': 'Saya sudah mulai persiapan ujian.',
  'ko|약속': 'Malam ini saya ada janji dengan teman.',
  'ko|연락': 'Tolong hubungi saya jika sudah tiba.',
  'ko|설명': 'Terima kasih atas penjelasan detailnya.',
  'ko|경험': 'Itu pengalaman yang tak terlupakan.',
  'ko|습관': 'Saya ingin membangun kebiasaan baik.',
  'ko|예약': 'Kita harus melakukan reservasi lebih awal.',
  'ko|어울리다': 'Warna itu sangat cocok untukmu.',
  'ko|안심하다': 'Saya merasa lega setelah mendengar kabarnya.',
  'ko|특별하다': 'Hari ini adalah hari yang spesial.',
  'ko|영향': 'Musik memberi pengaruh pada suasana hati.',
  'ko|오해': 'Saya ingin meluruskan salah paham ini.',
  'ko|분위기': 'Suasana kafenya tenang.',
  'ko|솔직히': 'Jujur saja saya agak gugup.',
  'ko|표현': 'Saya belajar ungkapan yang natural.',
  'ko|목적': 'Apa tujuan kunjungan Anda?',
  'ko|확인': 'Saya langsung mengecek surel tersebut.',
  'ko|해결': 'Masalahnya terselesaikan dengan tuntas.',
  'ko|인상': 'Kesan pertamanya sungguh baik.',
  'ko|결과': 'Hasil dari usaha keras sudah keluar.',
  'ko|검토': 'Saya akan meninjau proposalnya.',
  'ko|소통': 'Komunikasi yang lancar itu penting.',
  'ko|눈치': 'Karena peka membaca situasi, adaptasinya cepat.',
  'ko|증가': 'Pengguna daring mengalami peningkatan.',
  'ko|유지': 'Kita harus mempertahankan kebiasaan belajar.',
  'ko|필수적': 'Pengulangan konsisten mutlak diperlukan.',
  'ko|불가피하다': 'Perubahan jadwal tidak terhindarkan.',
  'ko|모순': 'Saya menemukan kontradiksi logis.',
  'ko|심층적': 'Analisis yang mendalam sangat dibutuhkan.',
  'ko|반면': 'Di samping kelebihannya yang besar, ada juga kekurangannya.',

  // ZH (50)
  'zh|我': 'Saya adalah orang Indonesia.',
  'zh|人': 'Orang-orang di sini sangat ramah.',
  'zh|朋友': 'Saya pergi minum teh bersama teman.',
  'zh|家人': 'Saya menyayangi keluarga saya.',
  'zh|名字': 'Permisi, siapa nama Anda?',
  'zh|今天': 'Hari ini cuacanya sungguh cerah.',
  'zh|明天': 'Sampai jumpa besok!',
  'zh|昨天': 'Kemarin saya belajar bahasa Mandarin.',
  'zh|时间': 'Kapan kamu punya waktu?',
  'zh|每天': 'Setiap hari saya mengulas dua puluh kata.',
  'zh|吃': 'Apakah kamu sudah makan malam?',
  'zh|喝': 'Saya ingin minum secangkir teh hangat.',
  'zh|去': 'Akhir pekan ini ayo kita pergi ke taman.',
  'zh|看': 'Saya suka menonton film Tiongkok.',
  'zh|买': 'Saya pergi ke supermarket membeli buah.',
  'zh|地铁': 'Naik kereta bawah tanah ke bandara sangat praktis.',
  'zh|饭店': 'Masakan restoran ini sangat enak.',
  'zh|水': 'Tolong beri saya segelas air hangat.',
  'zh|价格': 'Harga ini sangat masuk akal.',
  'zh|路': 'Permisi, bagaimana jalan menuju stasiun?',
  'zh|准备': 'Saya sudah siap sepenuhnya.',
  'zh|旅游': 'Saya berencana berwisata ke Shanghai.',
  'zh|帮助': 'Terima kasih atas bantuanmu.',
  'zh|问题': 'Tidak masalah, serahkan padaku.',
  'zh|希望': 'Semoga semuanya berjalan lancar.',
  'zh|习惯': 'Membaca setiap hari adalah kebiasaan baik.',
  'zh|决定': 'Saya memutuskan konsisten belajar Mandarin.',
  'zh|影响': 'Tidur memberi pengaruh besar pada daya ingat.',
  'zh|方便': 'Pembayaran lewat ponsel sangat praktis.',
  'zh|重要': 'Berlatih mendengar sangatlah penting.',
  'zh|经验': 'Dia punya banyak pengalaman mengajar.',
  'zh|误会': 'Jangan salah paham, saya hanya bercanda.',
  'zh|效率': 'Metode ini meningkatkan efisiensi.',
  'zh|目的': 'Menetapkan tujuan belajar dengan jelas adalah kunci.',
  'zh|解决': 'Kami segera menyelesaikan masalah itu.',
  'zh|解释': 'Tolong jelaskan sekali lagi.',
  'zh|支持': 'Terima kasih banyak atas dukungan semua orang.',
  'zh|坚持': 'Asal konsisten, pasti akan ada kemajuan.',
  'zh|印象': 'Beijing meninggalkan kesan mendalam bagi saya.',
  'zh|结果': 'Hasilnya bahkan lebih baik daripada perkiraan.',
  'zh|趋势': 'Belajar bahasa asing secara mandiri adalah sebuah tren.',
  'zh|沟通': 'Komunikasi yang baik mengurangi konflik.',
  'zh|明显': 'Kemajuan berbicaranya terlihat sangat jelas.',
  'zh|挑战': 'Ini adalah tantangan yang benar-benar baru.',
  'zh|优势': 'Berjalan lokal secara offline adalah keunggulannya.',
  'zh|不可避免': 'Membuat kesalahan tidak terhindarkan dalam belajar.',
  'zh|一举两得': 'Menonton drama sambil belajar Mandarin: sekali dayung dua hasil.',
  'zh|半途而废': 'Dalam mengerjakan sesuatu, pantang berhenti di tengah jalan.',
  'zh|言外之意': 'Apakah kamu menangkap makna tersirat ucapannya?',
  'zh|循序渐进': 'Belajar bahasa harus bertahap secara teratur.',

  // DE (50)
  'de|der Mensch': 'Setiap orang belajar dengan ritmenya sendiri.',
  'de|der Freund': 'Teman saya tinggal di Berlin.',
  'de|die Familie': 'Keluarga saya besar.',
  'de|der Name': 'Siapa nama Anda?',
  'de|heute': 'Hari ini saya punya waktu.',
  'de|morgen': 'Sampai besok pagi!',
  'de|gestern': 'Kemarin saya memasak.',
  'de|die Zeit': 'Saya tidak punya waktu.',
  'de|täglich': 'Saya berlatih dua puluh menit setiap hari.',
  'de|essen': 'Kami makan pukul dua belas.',
  'de|trinken': 'Saya suka minum teh hijau.',
  'de|gehen': 'Hari ini saya pergi ke bioskop.',
  'de|kaufen': 'Saya membeli roti segar.',
  'de|lernen': 'Belajar bahasa Jerman itu menyenangkan.',
  'de|der Bahnhof': 'Di mana stasiun utama?',
  'de|der Zug': 'Kereta berangkat tepat waktu.',
  'de|das Wasser': 'Tolong segelas air.',
  'de|der Preis': 'Harganya sangat wajar.',
  'de|die Straße': 'Jalan ini mengarah ke pasar.',
  'de|pünktlich': 'Ketepatan waktu sangat penting di Jerman.',
  'de|die Erfahrung': 'Itu pengalaman yang luar biasa.',
  'de|der Termin': 'Besok saya ada janji dengan dokter.',
  'de|erklären': 'Bisakah Anda menjelaskannya sekali lagi?',
  'de|vorbereiten': 'Saya sedang mempersiapkan diri untuk ujian.',
  'de|die Gewohnheit': 'Membaca adalah kebiasaan yang baik.',
  'de|einkaufen': 'Kami berbelanja pada hari Sabtu.',
  'de|besonders': 'Kue ini sangat lezat.',
  'de|erreichen': 'Saya ingin mencapai tujuan saya.',
  'de|das Ziel': 'Target saya adalah level B2.',
  'de|helfen': 'Ada yang bisa saya bantu?',
  'de|die Bewerbung': 'Lamaran kerja saya sudah siap.',
  'de|der Einfluss': 'Musik punya pengaruh besar bagi saya.',
  'de|das Missverständnis': 'Itu hanyalah sebuah salah paham.',
  'de|entscheiden': 'Kita harus memutuskan hari ini.',
  'de|die Lösung': 'Itu adalah solusi yang praktis.',
  'de|vergleichen': 'Kita sebaiknya membandingkan harga.',
  'de|bestätigen': 'Harap konfirmasi janji temunya.',
  'de|der Eindruck': 'Kesan pertama sangat menentukan.',
  'de|das Ergebnis': 'Hasilnya sangat meyakinkan.',
  'de|obwohl': 'Meskipun hujan, kami tetap keluar.',
  'de|die Herausforderung': 'Ini tantangan yang seru.',
  'de|nachhaltig': 'Kita membutuhkan solusi berkelanjutan.',
  'de|verbessern': 'Latihan memperbaiki pelafalan.',
  'de|trotzdem': 'Ini sulit, namun saya tetap melanjutkan.',
  'de|der Vorteil': 'Aplikasi offline menawarkan banyak keunggulan.',
  'de|unvermeidlich': 'Kesalahan tidak terhindarkan saat belajar.',
  'de|der Widerspruch': 'Ada kontradiksi di sini.',
  'de|unverzichtbar': 'Konsistensi adalah hal tak tergantikan.',
  'de|allerdings': 'Itu benar, namun masih kurang satu detail.',
  'de|auf den Punkt bringen': 'Dia langsung membawa topik ke intinya.',

  // AR (50)
  'ar|أَنَا': 'Saya berasal dari Indonesia.',
  'ar|صَدِيق': 'Ini sahabat akrab saya.',
  'ar|عَائِلَة': 'Saya sangat menyayangi keluarga saya.',
  'ar|اِسْم': 'Siapa namamu?',
  'ar|الْيَوْم': 'Cuaca hari ini sangat indah.',
  'ar|غَدًا': 'Sampai jumpa besok, insya Allah.',
  'ar|أَمْس': 'Saya belajar bahasa Arab kemarin.',
  'ar|وَقْت': 'Waktu sangatlah berharga.',
  'ar|كُلَّ يَوْم': 'Saya membaca setiap hari.',
  'ar|أَكَلَ': 'Saya makan makanan yang lezat.',
  'ar|شَرِبَ': 'Saya minum kopi di pagi hari.',
  'ar|ذَهَبَ': 'Saya pergi ke perpustakaan.',
  'ar|قَرَأَ': 'Saya membaca buku baru.',
  'ar|اِشْتَرَى': 'Saya membeli tiket perjalanan.',
  'ar|مَطَار': 'Bandara dekat dari hotel.',
  'ar|فُنْدُق': 'Saya memesan kamar di hotel.',
  'ar|مَاء': 'Saya ingin air dingin.',
  'ar|سِعْر': 'Harganya sangat sesuai.',
  'ar|طَرِيق': 'Ini jalan menuju masjid.',
  'ar|مَطْعَم': 'Restoran itu buka sekarang.',
  'ar|تَجْرِبَة': 'Itu adalah pengalaman yang bermanfaat.',
  'ar|مَوْعِد': 'Saya ada janji temu pada pukul tiga.',
  'ar|شَرْح': 'Terima kasih atas penjelasan yang jelas.',
  'ar|تَحْضِير': 'Persiapan sejak awal itu penting.',
  'ar|عَادَة': 'Membaca adalah kebiasaan yang luar biasa.',
  'ar|سَفَر': 'Saya suka bepergian dan belajar.',
  'ar|حَجْز': 'Saya ingin mengonfirmasi reservasi.',
  'ar|هَدَف': 'Target saya adalah menguasai bahasa ini.',
  'ar|مُسَاعَدَة': 'Terima kasih atas bantuannya.',
  'ar|خَاصّ': 'Hari ini adalah hari yang spesial.',
  'ar|تَأْثِير': 'Belajar memiliki pengaruh yang besar.',
  'ar|سُوءُ فَهْم': 'Terjadi salah paham kecil.',
  'ar|رَأْي': 'Menurut pendapat saya, ini benar.',
  'ar|قَرَار': 'Saya telah mengambil keputusan penting.',
  'ar|حَلّ': 'Kami menemukan solusi yang praktis.',
  'ar|مُقَارَنَة': 'Dibandingkan dengan tahun lalu.',
  'ar|تَأْكِيد': 'Mohon konfirmasi jadwal pertemuannya.',
  'ar|اِنْطِبَاع': 'Kesan pertamanya sangat positif.',
  'ar|نَتِيجَة': 'Hasilnya sangat memuaskan.',
  'ar|اِسْتِمْرَار': 'Konsistensi adalah rahasia kesuksesan.',
  'ar|تَحَدٍّ': 'Kita menghadapi tantangan-tantangan baru.',
  'ar|تَوَاصُل': 'Komunikasi yang jelas sangat dibutuhkan.',
  'ar|تَحْسِين': 'Kami berupaya meningkatkan kualitas.',
  'ar|مِيزَة': 'Salah satu keunggulan terpenting aplikasi ini.',
  'ar|اِتِّجَاه': 'Ini adalah tren global.',
  'ar|لَا مَفَرَّ مِنْهُ': 'Perkembangan adalah hal yang tidak terhindarkan.',
  'ar|تَنَاقُض': 'Tidak ada kontradiksi dalam pernyataan ini.',
  'ar|شَامِل': 'Kami menyusun rencana yang menyeluruh.',
  'ar|جَوْهَرِيّ': 'Ini adalah perbedaan yang fundamental.',
  'ar|بَيْنَ السُّطُور': 'Bacalah makna tersirat di balik kata-kata.',

  // ES (50)
  'es|persona': 'Dia adalah orang yang sangat ramah.',
  'es|amigo': 'Saya pergi ke bioskop bersama teman saya.',
  'es|familia': 'Keluarga saya tinggal di Jakarta.',
  'es|nombre': 'Siapa namamu?',
  'es|hoy': 'Hari ini cuacanya sangat cerah.',
  'es|mañana': 'Sampai jumpa besok.',
  'es|ayer': 'Kemarin saya belajar bahasa Spanyol.',
  'es|tiempo': 'Hari ini saya tidak punya banyak waktu.',
  'es|siempre': 'Saya selalu mengulas kartu hafalan saya.',
  'es|comer': 'Ayo kita makan tapas.',
  'es|beber': 'Saya ingin minum air dingin.',
  'es|ir': 'Saya pergi ke stasiun sekarang.',
  'es|ver': 'Saya suka menonton serial berbahasa Spanyol.',
  'es|comprar': 'Saya perlu membeli tiket.',
  'es|estación': 'Stasiunnya dekat.',
  'es|tren': 'Kereta tiba pukul delapan.',
  'es|agua': 'Tolong segelas air.',
  'es|precio': 'Harganya sangat masuk akal.',
  'es|calle': 'Jalan lurus terus menyusuri jalan ini.',
  'es|tienda': 'Toko buka pukul sembilan.',
  'es|experiencia': 'Itu pengalaman yang luar biasa.',
  'es|cita': 'Saya ada janji temu dengan dokter.',
  'es|explicar': 'Bisakah kamu menjelaskan ini sekali lagi?',
  'es|preparar': 'Saya sedang menyiapkan perjalanan ke Madrid.',
  'es|hábito': 'Membaca setiap hari adalah kebiasaan hebat.',
  'es|viajar': 'Saya sangat suka bepergian sendiri.',
  'es|reserva': 'Saya punya reservasi atas nama Raka.',
  'es|meta': 'Target saya adalah berbicara dengan lancar.',
  'es|ayuda': 'Terima kasih banyak atas bantuanmu.',
  'es|especial': 'Hari ini adalah hari yang spesial.',
  'es|influencia': 'Musik memiliki banyak pengaruh.',
  'es|malentendido': 'Itu hanyalah salah paham.',
  'es|aprovechar': 'Manfaatkan waktu luangmu.',
  'es|decidir': 'Saya memutuskan belajar dua puluh menit sehari.',
  'es|solución': 'Kami mencari solusi yang praktis.',
  'es|comparar': 'Berguna untuk membandingkan kedua metode.',
  'es|confirmar': 'Tolong konfirmasi kehadiranmu.',
  'es|impresión': 'Itu memberi saya kesan yang sangat baik.',
  'es|resultado': 'Hasilnya melampaui harapan saya.',
  'es|constancia': 'Konsistensi adalah kuncinya.',
  'es|desafío': 'Belajar bahasa adalah tantangan yang baik.',
  'es|sin embargo': 'Ini sulit; namun demikian, sangat sepadan.',
  'es|mejorar': 'Saya ingin meningkatkan pelafalan saya.',
  'es|ventaja': 'Belajar offline punya banyak keunggulan.',
  'es|tendencia': 'Itu adalah tren yang semakin kuat.',
  'es|imprescindible': 'Latihan harian mutlak penting.',
  'es|inevitable': 'Perubahan tidak terhindarkan.',
  'es|contradicción': 'Ada kontradiksi yang jelas.',
  'es|matizar': 'Sebaiknya beri nuansa halus pada gagasan itu.',
  'es|valer la pena': 'Usahanya benar-benar sepadan.',

  // FR (50)
  'fr|personne': 'Dia adalah orang yang sangat baik hati.',
  'fr|ami': 'Saya makan malam bersama teman saya malam ini.',
  'fr|famille': 'Keluarga saya tinggal jauh dari sini.',
  'fr|nom': 'Siapa nama Anda?',
  'fr|aujourd\'hui': 'Hari ini cuacanya cerah.',
  'fr|demain': 'Sampai besok pagi!',
  'fr|hier': 'Kemarin saya menonton film Prancis.',
  'fr|temps': 'Saya tidak punya banyak waktu.',
  'fr|toujours': 'Saya selalu mengulas kartu hafalan saya.',
  'fr|manger': 'Kita makan di bistro, yuk?',
  'fr|boire': 'Saya ingin minum kopi.',
  'fr|aller': 'Saya pergi ke stasiun sekarang.',
  'fr|voir': 'Saya ingin melihat Menara Eiffel.',
  'fr|acheter': 'Saya membeli roti baguette segar.',
  'fr|gare': 'Stasiun berjarak lima menit.',
  'fr|métro': 'Saya naik metro jalur 4.',
  'fr|eau': 'Tolong satu teko air putih.',
  'fr|prix': 'Berapa harga tiket ini?',
  'fr|rue': 'Teruskan lurus di jalan ini.',
  'fr|boulangerie': 'Toko roti buka pukul tujuh.',
  'fr|expérience': 'Itu adalah pengalaman yang indah.',
  'fr|rendez-vous': 'Saya ada janji temu tengah hari.',
  'fr|expliquer': 'Bisakah Anda menjelaskan aturan ini?',
  'fr|préparer': 'Saya sedang mempersiapkan perjalanan ke Prancis.',
  'fr|habitude': 'Membaca setiap hari adalah kebiasaan baik.',
  'fr|voyager': 'Saya suka sekali bepergian naik kereta.',
  'fr|réservation': 'Saya punya reservasi untuk dua malam.',
  'fr|objectif': 'Target saya adalah level B2.',
  'fr|aide': 'Terima kasih banyak atas bantuan Anda.',
  'fr|spécial': 'Ini adalah kesempatan yang spesial.',
  'fr|influence': 'Sinema punya pengaruh yang besar.',
  'fr|malentendu': 'Itu hanyalah salah paham sederhana.',
  'fr|avis': 'Menurut pendapat saya, ini sangat berguna.',
  'fr|décider': 'Saya memutuskan berlatih setiap pagi.',
  'fr|solution': 'Kami telah menemukan solusi yang baik.',
  'fr|comparer': 'Mari kita bandingkan kedua opsi ini.',
  'fr|confirmer': 'Saya mengonfirmasi kehadiran saya.',
  'fr|impression': 'Saya mendapat kesan yang sangat baik.',
  'fr|résultat': 'Hasilnya sangat menggembirakan.',
  'fr|régularité': 'Konsistensi membuat seluruh perbedaan.',
  'fr|défi': 'Ini tantangan yang menarik.',
  'fr|cependant': 'Ini singkat; namun demikian, sangat efektif.',
  'fr|améliorer': 'Metode ini meningkatkan daya ingat.',
  'fr|avantage': 'Keunggulan utamanya adalah gratis.',
  'fr|en revanche': 'Sedang hujan; sebaliknya, udaranya hangat.',
  'fr|incontournable': 'Buku ini wajib dibaca.',
  'fr|néanmoins': 'Gagasan itu kendati demikian tetap relevan.',
  'fr|inévitable': 'Perkembangan ini tampak tidak terhindarkan.',
  'fr|nuancer': 'Kita perlu memberi nuansa halus pada sudut pandang ini.',
  'fr|pertinent': 'Catatan Anda sangat tepat sasaran.',

  // NL (50)
  'nl|de mens': 'Setiap orang belajar dengan ritmenya sendiri.',
  'nl|de vriend': 'Teman saya tinggal di Utrecht.',
  'nl|de familie': 'Saya mengunjungi keluarga saya di akhir pekan.',
  'nl|de naam': 'Siapa namamu?',
  'nl|vandaag': 'Hari ini cuacanya cerah.',
  'nl|morgen': 'Sampai besok!',
  'nl|gisteren': 'Kemarin saya berlatih bahasa Belanda.',
  'nl|de tijd': 'Apakah kamu ada waktu sebentar?',
  'nl|elke dag': 'Saya membaca dua puluh menit setiap hari.',
  'nl|eten': 'Kita makan apa malam ini?',
  'nl|drinken': 'Saya suka minum secangkir kopi.',
  'nl|gaan': 'Saya pergi ke kantor naik sepeda.',
  'nl|kijken': 'Saya suka menonton serial Belanda.',
  'nl|kopen': 'Saya membeli bunga segar di pasar.',
  'nl|het station': 'Stasiun berada tepat di tikungan.',
  'nl|de fiets': 'Di Belanda semua orang punya sepeda.',
  'nl|het water': 'Boleh saya minta segelas air?',
  'nl|de prijs': 'Harganya sudah termasuk pajak PPN.',
  'nl|de straat': 'Jalan lurus menyusuri jalan ini.',
  'nl|gratis': 'Masuk ke taman ini gratis.',
  'nl|de ervaring': 'Itu pengalaman yang menyenangkan.',
  'nl|de afspraak': 'Saya ingin membuat janji temu.',
  'nl|uitleggen': 'Bisakah kamu menjelaskan itu sekali lagi?',
  'nl|voorbereiden': 'Saya sedang mempersiapkan diri untuk ujian.',
  'nl|de gewoonte': 'Mengulang adalah kebiasaan yang cerdas.',
  'nl|reizen': 'Saya suka bepergian naik kereta.',
  'nl|reserveren': 'Kami sudah memesan meja.',
  'nl|het doel': 'Target saya adalah berbicara lancar.',
  'nl|de hulp': 'Terima kasih atas bantuan cepatmu!',
  'nl|gezellig': 'Kemarin suasananya sangat hangat dan seru.',
  'nl|de invloed': 'Bahasa memengaruhi cara kita berpikir.',
  'nl|het misverstand': 'Itu hanya salah paham kecil.',
  'nl|volgens mij': 'Menurut saya, ini bekerja dengan sangat baik.',
  'nl|besluiten': 'Saya memutuskan berlatih setiap hari.',
  'nl|de oplossing': 'Itu solusi yang praktis.',
  'nl|vergelijken': 'Mari kita bandingkan kedua pilihan.',
  'nl|bevestigen': 'Bisakah Anda mengonfirmasi tanggalnya?',
  'nl|de indruk': 'Kesan pertama saya sangat baik.',
  'nl|het resultaat': 'Hasilnya terlihat jelas.',
  'nl|meenemen': 'Bawa jaketmu, udara akan dingin.',
  'nl|de uitdaging': 'Saya suka tantangan yang baik.',
  'nl|duurzaam': 'Hidup berkelanjutan menjadi norma baru.',
  'nl|verbeteren': 'Mendengarkan meningkatkan pelafalanmu.',
  'nl|het voordeel': 'Keunggulan besarnya adalah kecepatannya.',
  'nl|hoewel': 'Meskipun sibuk, saya tetap berlatih.',
  'nl|echter': 'Idenya sederhana; namun demikian, bekerja dengan baik.',
  'nl|onvermijdelijk': 'Membuat kesalahan tidak terhindarkan.',
  'nl|onmisbaar': 'Keteraturan tak tergantikan dalam belajar bahasa.',
  'nl|nuanceren': 'Kita perlu memberi nuansa halus pada gambaran itu.',
  'nl|relevant': 'Itu pertanyaan yang sangat relevan.',

  // RU (50)
  'ru|человек': 'Dia adalah orang yang sangat baik hati.',
  'ru|друг': 'Teman saya tinggal di Moskow.',
  'ru|семья': 'Saya punya keluarga besar.',
  'ru|имя': 'Siapa nama Anda?',
  'ru|сегодня': 'Hari ini cuacanya luar biasa bagus.',
  'ru|завтра': 'Sampai bertemu besok!',
  'ru|вчера': 'Kemarin saya belajar kosakata baru.',
  'ru|время': 'Apakah kamu punya waktu malam ini?',
  'ru|каждый день': 'Saya berlatih setiap hari.',
  'ru|есть': 'Kamu ingin makan apa?',
  'ru|пить': 'Saya suka minum teh hitam.',
  'ru|идти': 'Saya sedang berjalan kaki ke kafe.',
  'ru|смотреть': 'Saya menonton film dengan takarir.',
  'ru|купить': 'Saya perlu membeli tiket kereta.',
  'ru|метро': 'Metro berada di dekat sini.',
  'ru|поезд': 'Kereta berangkat pukul delapan.',
  'ru|вода': 'Tolong beri saya segelas air.',
  'ru|цена': 'Berapa harga buku ini?',
  'ru|улица': 'Ini jalan yang sangat indah.',
  'ru|магазин': 'Toko buka sampai pukul sepuluh.',
  'ru|опыт': 'Itu adalah pengalaman yang berguna.',
  'ru|встреча': 'Kita ada pertemuan pukul tiga.',
  'ru|объяснить': 'Bisakah Anda menjelaskan sekali lagi?',
  'ru|подготовка': 'Persiapan ujian berjalan dengan baik.',
  'ru|привычка': 'Membaca adalah kebiasaan yang luar biasa.',
  'ru|путешествовать': 'Saya bermimpi berkeliling dunia.',
  'ru|бронь': 'Saya punya reservasi di hotel.',
  'ru|цель': 'Target saya adalah berbicara dengan lancar.',
  'ru|помощь': 'Terima kasih banyak atas bantuannya!',
  'ru|особенный': 'Hari ini adalah hari yang spesial.',
  'ru|влияние': 'Latihan memberikan pengaruh yang kuat.',
  'ru|недоразумение': 'Itu hanyalah salah paham belaka.',
  'ru|мнение': 'Menurut pendapat saya, ini praktis.',
  'ru|решить': 'Saya memutuskan belajar bahasa Rusia setiap hari.',
  'ru|решение': 'Kami menemukan solusi sederhana.',
  'ru|сравнить': 'Mari kita bandingkan dua pilihan.',
  'ru|подтвердить': 'Tolong konfirmasi waktunya.',
  'ru|впечатление': 'Kota itu meninggalkan kesan yang kuat.',
  'ru|результат': 'Hasilnya melampaui harapan.',
  'ru|регулярность': 'Konsistensi lebih penting daripada kecepatan.',
  'ru|вызов': 'Ini adalah tantangan baru yang menarik.',
  'ru|однако': 'Bahasanya rumit, namun sangat indah.',
  'ru|улучшить': 'Pengulangan membantu meningkatkan daya ingat.',
  'ru|преимущество': 'Keunggulan utamanya adalah berjalan offline.',
  'ru|тенденция': 'Tren ini terus bertumbuh.',
  'ru|неизбежный': 'Kesalahan di awal tidak terhindarkan.',
  'ru|противоречие': 'Tidak ada kontradiksi apa pun di sini.',
  'ru|незаменимый': 'Kamus adalah alat yang tak tergantikan.',
  'ru|несмотря на': 'Meskipun lelah, saya tetap berlatih.',
  'ru|существенный': 'Ini adalah langkah maju yang signifikan.',

  // TH (50)
  'th|ฉัน / ผม': 'Saya berasal dari Indonesia.',
  'th|คน': 'Orang Thailand sangat ramah.',
  'th|เพื่อน': 'Pergi makan bersama teman.',
  'th|ครอบครัว': 'Saya sangat menyayangi keluarga saya.',
  'th|ชื่อ': 'Siapa nama Anda?',
  'th|วันนี้': 'Hari ini cuacanya sangat bagus.',
  'th|พรุ่งนี้': 'Sampai ketemu besok ya.',
  'th|เมื่อวาน': 'Kemarin saya belajar bahasa Thailand.',
  'th|เวลา': 'Sore ini apakah kamu ada waktu?',
  'th|ทุกวัน': 'Saya mengulas kosakata setiap hari.',
  'th|กิน': 'Sudah makan atau belum?',
  'th|ดื่ม': 'Mau minum segelas es kopi?',
  'th|ไป': 'Ingin pergi berwisata ke Chiang Mai.',
  'th|ดู': 'Saya suka sekali menonton serial Thailand.',
  'th|ซื้อ': 'Pergi membeli buah di pasar.',
  'th|รถไฟฟ้า': 'Naik kereta BTS/MRT sangat praktis.',
  'th|ร้านอาหาร': 'Restoran ini sangat enak.',
  'th|น้ำ': 'Minta sebotol air putih, ya.',
  'th|ราคา': 'Harganya tidak mahal sama sekali.',
  'th|ถนน': 'Jalan lurus terus menyusuri jalan ini.',
  'th|ประสบการณ์': 'Ini adalah pengalaman yang sangat baik.',
  'th|นัด': 'Hari ini saya ada janji dengan teman sore hari.',
  'th|อธิบาย': 'Bisakah bantu jelaskan sekali lagi?',
  'th|เตรียมตัว': 'Sedang mempersiapkan diri untuk ujian.',
  'th|นิสัย': 'Membaca setiap hari adalah kebiasaan baik.',
  'th|ท่องเที่ยว': 'Suka berwisata dan mencicipi kuliner lokal.',
  'th|จอง': 'Sudah memesan hotel sebelumnya.',
  'th|เป้าหมาย': 'Target saya adalah berbicara dengan lancar.',
  'th|ช่วย': 'Terima kasih sudah membantu, ya.',
  'th|พิเศษ': 'Hari ini adalah hari yang spesial.',
  'th|อิทธิพล': 'Lagu punya pengaruh besar terhadap perasaan.',
  'th|เข้าใจผิด': 'Jangan salah paham, ya.',
  'th|เกรงใจ': 'Tidak perlu sungkan, ya.',
  'th|ตัดสินใจ': 'Memutuskan belajar dua puluh menit sehari.',
  'th|วิธีแก้': 'Kami sudah menemukan solusi yang bagus.',
  'th|เปรียบเทียบ': 'Coba bandingkan kedua cara ini.',
  'th|ยืนยัน': 'Saya ingin mengonfirmasi waktu janji temu.',
  'th|ประทับใจ': 'Sangat terkesan dengan pelayanannya.',
  'th|ผลลัพธ์': 'Hasilnya melampaui ekspektasi.',
  'th|สม่ำเสมอ': 'Berlatih secara konsisten akan membuatmu cepat mahir.',
  'th|ความท้าทาย': 'Ini tantangan yang sangat seru.',
  'th|อย่างไรก็ตาม': 'Meski sulit, namun demikian kita tetap berusaha.',
  'th|พัฒนา': 'Ingin mengembangkan keterampilan mendengar.',
  'th|ข้อดี': 'Keunggulannya adalah bisa dipakai offline.',
  'th|แนวโน้ม': 'Belajar daring memiliki tren yang terus naik.',
  'th|หลีกเลี่ยงไม่ได้': 'Perubahan adalah hal yang tidak terhindarkan.',
  'th|การสื่อสาร': 'Komunikasi yang jelas sangatlah penting.',
  'th|จำเป็นอย่างยิ่ง': 'Fondasi yang kuat mutlak diperlukan.',
  'th|แม้ว่า': 'Meskipun waktunya sedikit, tetap bisa berlatih.',
  'th|ใจเย็นๆ': 'Mari bicara pelan-pelan, tetap tenang ya.'
};

function parseCsvLine(line) {
  const fields = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

function mapCategory(modName) {
  const m = String(modName || '').toLowerCase();
  if (/waktu|rutinitas/.test(m)) return 'waktu';
  if (/aktivitas/.test(m)) return 'kerja';
  if (/travel|tempat/.test(m)) return 'travel';
  if (/sapaan|dasar/.test(m)) return 'frasa';
  if (/opini|media|budaya|drama/.test(m)) return 'opini';
  if (/bisnis|formal|berita|lanjutan|topik/.test(m)) return 'akademik';
  return 'kosakata';
}

const rawText = fs.readFileSync(CSV_PATH, 'utf8').replace(/^\uFEFF/, '');
const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
const header = parseCsvLine(lines[0]).map((h) => h.trim());
const rows = lines.slice(1).map((l) => {
  const cols = parseCsvLine(l);
  const obj = {};
  header.forEach((h, i) => { obj[h] = (cols[i] || '').trim(); });
  return obj;
});

const byLang = new Map();
rows.forEach((r) => {
  const code = String(r.Language_Code || '').toLowerCase();
  if (!LANG_META[code]) return;
  if (!byLang.has(code)) byLang.set(code, []);
  byLang.get(code).push(r);
});

const convertedPacks = [];
let missingTrans = 0;

byLang.forEach((langRows, code) => {
  const meta = LANG_META[code];
  const modMap = new Map();
  const modules = [];
  const flashcards = [];
  const quizzes = [];

  langRows.forEach((r, idx) => {
    const lvl = r.Level || meta.roadmap_levels[1] || 'A1';
    const topicTitle = r.Module || `Kosakata Inti ${lvl}`;
    const modKey = `${lvl}::${topicTitle}`;
    if (!modMap.has(modKey)) {
      const mId = `${code}-k10-m${String(modules.length + 1).padStart(2, '0')}`;
      modMap.set(modKey, mId);
      modules.push({
        id: mId,
        level: lvl,
        title: topicTitle,
        order: 60 + modules.length,
        estimated_minutes: 20,
        objectives: [
          `Menguasai kosakata inti topik "${topicTitle}" pada level ${lvl}`,
          `Melatih pelafalan dan pemakaian kata dalam kalimat kontekstual ${meta.name_id}`
        ]
      });
    }
    const modId = modMap.get(modKey);
    const exId = EXAMPLE_ID_MAP[`${code}|${r.Lemma}`] || `Contoh pemakaian "${r.Lemma}" (${r.Definition}).`;
    if (!EXAMPLE_ID_MAP[`${code}|${r.Lemma}`]) missingTrans++;

    flashcards.push({
      id: `${code}-k10-c${String(idx + 1).padStart(3, '0')}`,
      module_id: modId,
      level: lvl,
      category: mapCategory(topicTitle),
      front: r.Lemma,
      reading: r.Romaji || r.Lemma,
      romaji: r.Romaji || r.Lemma,
      meaning_id: r.Definition,
      example_native: r.Example || r.Lemma,
      example_romaji: r.Romaji || '',
      example_id: exId,
      mnemonic: `Topik: ${topicTitle} (${lvl}).`,
      srs: { ease_factor: 2.5, interval_days: 0, repetitions: 0, due_date: null }
    });
  });

  // Generate 5 curated quizzes per language across levels
  for (let i = 0; i < 5 && i * 10 < flashcards.length; i++) {
    const fc = flashcards[i * 10];
    const dist = [
      flashcards[(i * 10 + 1) % flashcards.length].meaning_id,
      flashcards[(i * 10 + 3) % flashcards.length].meaning_id,
      flashcards[(i * 10 + 5) % flashcards.length].meaning_id
    ];
    const opts = Array.from(new Set([fc.meaning_id, ...dist])).sort();
    quizzes.push({
      id: `${code}-k10-q${i + 1}`,
      module_id: fc.module_id,
      level: fc.level,
      type: 'multiple_choice',
      prompt: `Apa arti dari "${fc.front}" (${fc.romaji})?`,
      options: opts,
      answer: fc.meaning_id,
      explanation_id: `"${fc.front}" (${fc.romaji}) berarti "${fc.meaning_id}". Contoh: ${fc.example_native} (${fc.example_id})`
    });
  }

  convertedPacks.push({
    schema_version: '1.0',
    language: meta,
    modules,
    flashcards,
    quizzes,
    dialogs: [],
    readings: [],
    grammar: []
  });
});

fs.writeFileSync(OUT_JSON, JSON.stringify(convertedPacks, null, 2), 'utf8');

// Bundle into data/extra-packs.js (idempotently replacing any prior k10 packs)
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(EXTRA_PACKS_JS, 'utf8'), ctx);
const existingPacks = ctx.window.LingoData.EXTRA_PACKS.filter(
  (p) => !(p && Array.isArray(p.modules) && p.modules.some((m) => /-k10-m\d+$/.test(m.id)))
);
const finalPacks = existingPacks.concat(convertedPacks);
const outJs = `/* LingoLokal Built-in Extra Language Packs (Auto-bundled, 100% Offline) */\n(function (global) {\n  'use strict';\n  global.LingoData = global.LingoData || {};\n  global.LingoData.EXTRA_PACKS = ${JSON.stringify(finalPacks, null, 2)};\n})(window);\n`;
fs.writeFileSync(EXTRA_PACKS_JS, outJs, 'utf8');

console.log('Converted 10-lang CSV:', {
  languages: convertedPacks.length,
  totalRows: rows.length,
  missingExampleIdTranslations: missingTrans,
  totalBundledPacks: finalPacks.length
});
