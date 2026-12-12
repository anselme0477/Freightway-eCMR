import type { Dict } from '../../locales/en';
import type { TermsLegalKey } from '../keys';

const termsEs: Pick<Dict, TermsLegalKey> = {
  'legal.terms.title': 'Condiciones de uso',
  'legal.terms.updated':
    'Condiciones de producto alineadas con la aplicación FreightWay e-CMR. No constituyen asesoramiento legal — revise con asesoría belga antes del uso en producción.',
  'legal.terms.provider':
    'Fecha de efecto: diciembre de 2025 · Proveedor: [Su entidad legal, p. ej. Freightway BV], [Ciudad], Bélgica · Número de empresa (BCE/KBO): [0XXX.XXX.XXX]',
  'legal.terms.s1.title': '1. Alcance del servicio y cumplimiento legal (Bélgica y UE)',
  'legal.terms.s1.body':
    'FreightWay e-CMR es un servicio de software para crear, asignar, firmar, exportar y verificar cartas de porte electrónicas (e-CMR) en transporte por carretera. Apoya flujos acordes con la digitalización del CMR (incluido el Protocolo adicional de 2008 donde esté ratificado), práctica e-CMR del Benelux y objetivos eFTI de la UE (Reglamento (UE) 2020/1056), sin sustituir su propio análisis jurídico.\n\nUsted es responsable de confirmar que un e-CMR (y enlaces públicos de seguimiento o verificación) se acepta en cada ruta, frontera y contrato, y de llevar CMR en papel u otras copias cuando la ley o la contraparte lo exijan.',
  'legal.terms.s2.title': '2. Firmas electrónicas e integridad criptográfica',
  'legal.terms.s2.body':
    'Conductores y partes firman en la aplicación; las firmas se guardan en el envío. Es prueba de intención en la plataforma, no firma electrónica cualificada eIDAS automática salvo que implemente un prestador cualificado.\n\nAl exportar PDF, el servicio calcula una huella SHA-256 de los bytes del archivo y puede almacenarla en el envío. El sellado para control en carretera, eventos de auditoría y (si procede) códigos de verificación apoyan integridad y trazabilidad. Los envíos inmutables o activados limitan cambios según las reglas de su espacio. Las modificaciones quedan en historial y auditoría en lugar de sobrescribir silenciosamente vistas selladas.',
  'legal.terms.s3.title': '3. Alojamiento de datos, conservación y minimización (RGPD)',
  'legal.terms.s3.body':
    'A diferencia de un registro solo de «cero almacenamiento», FreightWay aloja datos operativos: cuenta e inquilino, campos CMR, firmas, auditoría y GPS que active, facturación y huellas criptográficas. El procesamiento usa PostgreSQL y almacenamiento de objetos en nuestra nube (EEE en producción).\n\nLas fotos de conductor usan staging RGPD privado por defecto (normalmente 48 h, luego purga). Los PDF se generan en sus dispositivos; guardamos huellas SHA-256, no sus archivos PDF. En Ajustes → Archivo, clientes Professional y Enterprise pueden enviar exportaciones a webhook HTTPS o ajustar TTL de staging. Controles de acceso (incl. RLS), cifrado en tránsito y minimización (purga de staging, datos públicos limitados tras sellado). SHA-256 no reconstruye un PDF; conservamos metadatos hasta borrado o TTL.',
  'legal.terms.s4.title': '4. Responsabilidades del usuario y archivo legal',
  'legal.terms.s4.body':
    'Usted es el único responsable de la exactitud de datos de transporte, descripciones, pesos, referencias aduaneras y partes introducidas por sus usuarios. Debe configurar archivo y retención según normas fiscales, contables y de transporte belgas (incluida retención plurianual), descargar y respaldar PDF, y asegurar documentación válida en controles (digital o papel).\n\nProteja credenciales, códigos de acceso y acceso de despacho. Planes, pruebas y facturación en Ajustes → Facturación. Podemos suspender por abuso, riesgo de seguridad o impago.',
  'legal.terms.s5.title': '5. Privacidad, seguridad, ley aplicable y responsabilidad',
  'legal.terms.s5.body':
    'Tratamos datos personales (conductores, contactos, firmas, ubicación de auditoría) según el RGPD y la ley belga de 30 de julio de 2018. Vea #privacy. No vendemos sus datos. Puede haber divulgación a socios vía el producto, subencargados o autoridades cuando la ley lo exija (p. ej. policía, aduanas o inspección de movilidad belgas).\n\nLey aplicable: derecho belga. Los litigios se someten a los tribunales de empresa (Ondernemingsrechtbank / Tribunal de l\'entreprise) de [su distrito judicial, p. ej. Amberes o Turnhout], salvo normas imperativas de consumo.\n\nEl servicio se presta con diligencia razonable. Salvo donde la ley prohíba limitar responsabilidad, nuestra responsabilidad agregada se limita a las tarifas pagadas en los doce meses anteriores a la reclamación.',
};

export default termsEs;