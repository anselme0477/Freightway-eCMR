import type { Dict } from '../../locales/en';
import type { TermsLegalKey } from '../keys';

const termsTr: Pick<Dict, TermsLegalKey> = {
  'legal.terms.title': 'Kullanım koşulları',
  'legal.terms.updated':
    'FreightWay e-CMR uygulamasıyla uyumlu ürün koşulları. Hukuki tavsiye değildir — üretim kullanımından önce Belçika hukuk danışmanına inceletin.',
  'legal.terms.provider':
    'Yürürlük tarihi: Aralık 2025 · Sağlayıcı: [Tüzel kişiliğiniz, örn. Freightway BV], [Şehir], Belçika · İşletme numarası (KBO/BCE): [0XXX.XXX.XXX]',
  'legal.terms.s1.title': '1. Hizmet kapsamı ve hukuki uyum (Belçika ve AB)',
  'legal.terms.s1.body':
    'FreightWay e-CMR, karayolu taşımacılığında elektronik konşimento (e-CMR) oluşturmak, atamak, imzalamak, dışa aktarmak ve doğrulamak için bir yazılım hizmetidir. CMR\'nin dijitalleştirilmesi (ratifiye edildiğinde 2008 Ek Protokolü), Benelux e-CMR uygulaması ve AB eFTI hedefleri (AB) 2020/1056 sayılı Tüzük) ile uyumlu iş akışlarını destekler; kendi hukuki değerlendirmenizin yerini almaz.\n\nHer rota, sınır ve sözleşmede e-CMR\'nin (ve herkese açık track/verify bağlantılarının) kabul edildiğini doğrulamak ve yargı veya karşı taraf gerektirdiğinde kağıt CMR veya yedek taşımak sizin sorumluluğunuzdadır.',
  'legal.terms.s2.title': '2. Elektronik imzalar ve kriptografik bütünlük',
  'legal.terms.s2.body':
    'Sürücüler ve taraflar uygulamada imzalar; imzalar gönderide saklanır. Platformda niyet kanıtıdır; nitelikli eIDAS imzası değildir, kalifiye güven hizmeti eklemediğiniz sürece.\n\nPDF dışa aktarımında hizmet dosya baytlarının SHA-256 parmak izini hesaplar ve gönderide saklayabilir. Yol kontrolü için mühürleme, denetim olayları ve (etkinse) doğrulama kodları bütünlük ve izlenebilirlik sağlar. Değişmez veya etkinleştirilmiş gönderiler çalışma alanı kurallarına göre değişiklikleri sınırlar. Değişiklikler geçmiş ve denetimde görünür; mühürlü görünümler sessizce ezilmez.',
  'legal.terms.s3.title': '3. Veri barındırma, saklama ve minimizasyon (GDPR)',
  'legal.terms.s3.body':
    'Yalnızca «sıfır depolama» defterinin aksine FreightWay operasyonel verileri barındırır: hesap ve kiracı, CMR alanları, imzalar, etkinleştirdiğiniz GPS/denetim, faturalama ve kriptografik parmak izleri. İşleme PostgreSQL ve bulut nesne depolaması kullanır (üretimde AEA barındırma).\n\nSürücü fotoğrafları varsayılan olarak özel GDPR staging kullanır (genelde 48 saat, sonra otomatik silme). PDF\'ler cihazlarınızda oluşturulur; PDF dosyalarını değil SHA-256 parmak izlerini saklarız. Ayarlar → Arşiv altında Professional ve Enterprise kiracıları HTTPS webhook\'a export gönderebilir veya staging TTL ayarlayabilir. Erişim kontrolleri (RLS dahil), aktarımda şifreleme ve veri minimizasyonu uygulanır. SHA-256 PDF\'e dönüşmez; meta veriler silme veya TTL\'ye kadar kalır.',
  'legal.terms.s4.title': '4. Kullanıcı yükümlülükleri ve yasal arşivleme',
  'legal.terms.s4.body':
    'Kullanıcılarınızın girdiği taşıma verileri, mal tanımları, ağırlıklar, gümrük referansları ve taraf bilgilerinin doğruluğundan yalnızca siz sorumlusunuz. Belçika vergi, muhasebe ve taşıma kurallarına uygun arşiv ve saklama yapın (çok yıllı saklama dahil), PDF indirin ve yedekleyin, yol kontrollerinde geçerli belge sağlayın (dijital veya kağıt).\n\nKimlik bilgilerini, katılım kodlarını ve dispatcher erişimini koruyun. Planlar, deneme ve faturalama Ayarlar → Faturalama altındadır. Kötüye kullanım, güvenlik riski veya ödememe durumunda erişimi askıya alabiliriz.',
  'legal.terms.s5.title': '5. Gizlilik, güvenlik, uygulanacak hukuk ve sorumluluk',
  'legal.terms.s5.body':
    'Kişisel verileri (sürücüler, iletişim, imzalar, konum denetimi) GDPR ve 30 Temmuz 2018 Belçika yasası kapsamında işleriz. Bkz. #privacy. Verilerinizi satmayız. Ürün üzerinden ortaklara, alt işleyicilere veya kanunen yetkili makamlara (ör. Belçika polisi, gümrük veya mobilite denetimi) açıklama yapılabilir.\n\nUygulanacak hukuk: Belçika hukuku. Uyuşmazlıklar, zorunlu tüketici kuralları aksini öngörmedikçe, [yargı bölgeniz, örn. Anvers veya Turnhout] İş Mahkemesi\'nin (Ondernemingsrechtbank / Tribunal de l\'entreprise) münhasır yetkisindedir.\n\nHizmet makul özenle sunulur. Kanunun izin verdiği ölçüde toplam sorumluluk, talepten önceki on iki ayda ödenen ücretlerle sınılıdır.',
};

export default termsTr;