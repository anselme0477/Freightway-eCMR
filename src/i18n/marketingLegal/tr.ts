import type { Dict } from '../locales/en';
import type { MarketingLegalKey } from './keys';

const tr: Pick<Dict, MarketingLegalKey> = {
  'faq.title': 'Sıkça sorulan sorular',
  'faq.q1': 'FreightWay CMR nedir?',
  'faq.a1':
    'FreightWay, e-CMR iş akışları için bir web uygulamasıdır: dispatcher\'lar gönderi oluşturur ve atar, sürücüler imza ve fotoğraf alır, siz yol kontrolleri için track ve verify bağlantılı PDF dışa aktarırsınız.',
  'faq.q2': 'Sürücüler şirketime nasıl katılır?',
  'faq.a2':
    'Sahip veya dispatcher Ekip ayarlarında sürücü e-postasını ekler ve katılım kodunu paylaşır. Sürücı Sürücü portalında oturum açar ve kodu bir kez girer.',
  'faq.q3': 'Track ve verify nedir?',
  'faq.a3':
    'Track, referans veya doğrulama koduyla sınırlı gönderi durumu gösterir. Verify, indirilen PDF\'in dışa aktarımda kaydedilen parmak iziyle hâlâ eşleşip eşleşmediğini kontrol eder.',
  'faq.q4': 'Verilerim nerede saklanır?',
  'faq.a4':
    'Operasyonel veriler FreightWay çalışma alanınızda (barındırılan PostgreSQL) durur. Sürücü fotoğrafları tüm planlarda süreli özel GDPR staging kullanır; Pro ve Enterprise HTTPS webhook\'a dışa aktarım gönderebilir. PDF\'ler cihazlarınızda oluşturulur — PDF dosyalarını değil parmak izlerini saklarız. Ayarlar → Arşiv.',
  'faq.q5': 'Nasıl yükseltir veya iptal ederim?',
  'faq.a5':
    'Planlar ve faturalama Ayarlar → Faturalama altındadır. Hesap, gizlilik veya teknik destek: admin@freightway.eu.',
  'faq.q6': 'Tüm CMR ve fotoğraflarımı yıllarca saklıyor musunuz?',
  'faq.a6':
    'Hayır. FreightWay günlük operasyon ve bütünlük içindir; tek 7–10 yıllık yasal arşiviniz değildir. PDF indirin ve yedekleyin, Pro+ ile webhook veya yerel arşiv kullanın ve saklama yükümlülüklerinize uyun. Gönderi meta verileri ve SHA-256 parmak izleri şartlarda belirtildiği gibi daha uzun tutulabilir.',
  'faq.q7': 'Ne tür elektronik imzalar kullanıyorsunuz?',
  'faq.a7':
    'Taraflar uygulamada imzalar; imza gönderiye kaydedilir. Platformda niyet kanıtıdır; nitelikli eIDAS imzası değildir, kalifiye güven hizmeti eklemediğiniz sürece.',
  'faq.q8': 'Sürücüler zayıf bağlantıda çalışabilir mi?',
  'faq.a8':
    'Sürücü modülü kuyruk ve bağlantı dönünce senkron destekler (Plus ve üzeri, denemede dahil). Yine de kontroller için PDF dışa aktarmalı veya paylaşmalıdırlar.',
  'faq.q9': 'Abonelik planları neyi değiştirir?',
  'faq.a9':
    'Tümünde dispatcher paneli ve seferler vardır. Plus: sürücü portalı, hasar fotoğrafları, çevrimdışı senkron, ESG. Pro: webhook arşivi, Google Takvim, UBL e-posta dışa aktarımı vb. Enterprise: ihbar hattı, Peppol, PDF sipariş içe aktarma, PDF markalama. Limitler ve fiyatlar Ayarlar → Faturalama.',
  'faq.q10': 'Dispatcher olarak nasıl başlarım?',
  'faq.a10':
    'Oturum açın, paneli açın, gönderi oluşturun veya atayın. Ekip ayarlarından katılım kodunu paylaşın. Toplama ve teslimattan sonra imzaları toplayın, PDF dışa aktarın, gerekirse track veya verify kullanın.',
  'legal.privacy.title': 'Gizlilik bildirimi',
  'legal.privacy.updated':
    'Son güncelleme: Aralık 2025. Ürün taslağı — yasal kullanımdan önce hukuk danışmanınıza inceletin.',
  'legal.privacy.s1.title': 'Biz kimiz',
  'legal.privacy.s1.body':
    'FreightWay CMR AB karayolu taşıyıcıları ve dispatcher\'lar içindir. Gizlilik: admin@freightway.eu.',
  'legal.privacy.s2.title': 'İşlediğimiz veriler',
  'legal.privacy.s2.body':
    'Hesap, CMR/gönderi alanları, imzalar, etkinleştirdiğiniz GPS denetim olayları, yüklenen belgeler ve faturalama meta verilerini işleriz. Herkese açık track/verify yalnızca dispatcher\'ın yol kontrolü için mühürlediğini gösterir.',
  'legal.privacy.s3.title': 'Haklarınız',
  'legal.privacy.s3.body':
    'GDPR kapsamında erişim, düzeltme, dışa aktarma veya silme talep edebilirsiniz. admin@freightway.eu adresine yazın; yasal sürelerde yanıtlarız.',
};

export default tr;