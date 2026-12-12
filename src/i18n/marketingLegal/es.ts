import type { Dict } from '../locales/en';
import type { MarketingLegalKey } from './keys';

const es: Pick<Dict, MarketingLegalKey> = {
  'faq.title': 'Preguntas frecuentes',
  'faq.q1': '¿Qué es FreightWay CMR?',
  'faq.a1':
    'FreightWay es una web para flujos e-CMR: los despachadores crean y asignan envíos, los conductores capturan firmas y fotos, y usted exporta PDF con enlaces de seguimiento y verificación para controles en carretera.',
  'faq.q2': '¿Cómo se unen los conductores a mi empresa?',
  'faq.a2':
    'Un propietario o despachador añade el correo del conductor en Equipo y comparte el código de acceso. El conductor inicia sesión en el portal Conductor e introduce el código una vez.',
  'faq.q3': '¿Qué son track y verify?',
  'faq.a3':
    'Track muestra un estado limitado del envío por referencia o código. Verify comprueba que un PDF descargado coincide con la huella guardada al exportar.',
  'faq.q4': '¿Dónde se almacenan mis datos?',
  'faq.a4':
    'Los datos operativos están en su espacio FreightWay (PostgreSQL alojado). Las fotos usan almacenamiento temporal RGPD privado (limitado en el tiempo) en todos los planes; Pro y Enterprise pueden enviar exportaciones a su webhook HTTPS. Los PDF se generan en sus dispositivos; guardamos huellas, no sus archivos PDF. Vea Ajustes → Archivo.',
  'faq.q5': '¿Cómo cambio de plan o cancelo?',
  'faq.a5':
    'Planes y facturación en Ajustes → Facturación. Ayuda de cuenta, privacidad o técnica: admin@freightway.eu.',
  'faq.q6': '¿Guardan todos mis CMR y fotos durante años?',
  'faq.a6':
    'No. FreightWay sirve para la operación diaria y la integridad, no como único archivo legal de 7–10 años. Descargue y respalde PDF, use webhook o archivo local en Pro+ y cumpla sus obligaciones de conservación. Podemos conservar metadatos y huellas SHA-256 más tiempo según nuestros términos.',
  'faq.q7': '¿Qué tipo de firmas electrónicas usan?',
  'faq.a7':
    'Las partes firman en la app; la firma se guarda en el envío. Es prueba de intención en la plataforma, no una firma eIDAS cualificada automática salvo que integre un prestador cualificado.',
  'faq.q8': '¿Pueden los conductores trabajar con mala conexión?',
  'faq.a8':
    'El módulo conductor admite cola y sincronización al recuperar conexión (Plus o superior, incluido en prueba). Aun así deben exportar o compartir PDF para controles.',
  'faq.q9': '¿Qué cambian los planes de suscripción?',
  'faq.a9':
    'Todos incluyen panel de despacho y viajes. Plus: portal conductor, fotos de daños, sync offline y ESG. Pro: archivo webhook, Google Calendar, export UBL por correo, etc. Enterprise: canal de denuncias, Peppol, importación PDF y marca PDF. Límites y precios en Ajustes → Facturación.',
  'faq.q10': '¿Cómo empiezo como despachador?',
  'faq.a10':
    'Inicie sesión, abra el panel, cree o asigne un envío. Comparta el código desde Equipo. Tras carga y entrega, recoja firmas, exporte el PDF y use track o verify si hace falta.',
  'legal.privacy.title': 'Aviso de privacidad',
  'legal.privacy.updated':
    'Última actualización: diciembre de 2025. Borrador de producto — revise con su asesor legal antes de uso jurídico.',
  'legal.privacy.s1.title': 'Quiénes somos',
  'legal.privacy.s1.body':
    'FreightWay CMR está orientado a transportistas por carretera y despachadores en la UE. Privacidad: admin@freightway.eu.',
  'legal.privacy.s2.title': 'Datos que tratamos',
  'legal.privacy.s2.body':
    'Tratamos cuenta, campos CMR/envío, firmas, eventos GPS de auditoría que active, documentos subidos y metadatos de facturación. Track/verify públicos solo muestran lo que el despachador selló para control en carretera.',
  'legal.privacy.s3.title': 'Sus derechos',
  'legal.privacy.s3.body':
    'Según el RGPD puede solicitar acceso, rectificación, exportación o supresión. Escriba a admin@freightway.eu; responderemos en plazos legales.',
};

export default es;