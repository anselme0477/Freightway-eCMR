import type { Dict } from '../../locales/en';
import type { TermsLegalKey } from '../keys';

const termsPt: Pick<Dict, TermsLegalKey> = {
  'legal.terms.title': 'Termos de utilização',
  'legal.terms.updated':
    'Termos de produto alinhados com a aplicação FreightWay e-CMR. Não constituem aconselhamento jurídico — reveja com assessoria belga antes de uso em produção.',
  'legal.terms.provider':
    'Data de efeito: dezembro de 2025 · Prestador: [A sua entidade legal, ex. Freightway BV], [Cidade], Bélgica · Número de empresa (BCE/KBO): [0XXX.XXX.XXX]',
  'legal.terms.s1.title': '1. Âmbito do serviço e conformidade legal (Bélgica e UE)',
  'legal.terms.s1.body':
    'O FreightWay e-CMR é um serviço de software para criar, atribuir, assinar, exportar e verificar conhecimentos de embarque eletrónicos (e-CMR) no transporte rodoviário. Apoia fluxos alinhados com a digitalização da CMR (incluindo o Protocolo Adicional de 2008 onde ratificado), prática e-CMR do Benelux e objetivos eFTI da UE (Regulamento (UE) 2020/1056), sem substituir a sua avaliação jurídica.\n\nÉ responsável por confirmar que um e-CMR (e ligações públicas de track/verify) é aceite em cada rota, fronteira e contrato, e por transportar CMR em papel ou outros backups quando exigido.',
  'legal.terms.s2.title': '2. Assinaturas eletrónicas e integridade criptográfica',
  'legal.terms.s2.body':
    'Motoristas e partes assinam na aplicação; as assinaturas ficam na remessa. É prova de intenção na plataforma, não assinatura eletrónica qualificada eIDAS automática salvo integração de um prestador qualificado.\n\nNa exportação PDF o serviço calcula uma impressão digital SHA-256 dos bytes do ficheiro e pode guardá-la na remessa. O selo para controlo rodoviário, eventos de auditoria e (se ativo) códigos de verificação suportam integridade e rastreabilidade. Remessas imutáveis ou ativadas limitam alterações segundo as regras do workspace. Emendas aparecem no histórico e auditoria sem sobrescrever vistas seladas.',
  'legal.terms.s3.title': '3. Alojamento de dados, retenção e minimização (RGPD)',
  'legal.terms.s3.body':
    'Ao contrário de um registo apenas «zero storage», o FreightWay aloja dados operacionais: conta e tenant, campos CMR, assinaturas, auditoria e GPS que ativar, faturação e impressões criptográficas. O processamento usa PostgreSQL e armazenamento de objetos na nossa cloud (EEE em produção).\n\nAs fotos de motorista usam staging RGPD privado por defeito (tipicamente 48 h, depois purge). Os PDF são gerados nos seus dispositivos; guardamos impressões SHA-256, não os ficheiros PDF. Em Definições → Arquivo, tenants Professional e Enterprise podem enviar exportações para webhook HTTPS ou ajustar TTL de staging. Controlos de acesso (incl. RLS), encriptação em trânsito e minimização (purge de staging, dados públicos limitados após selo). SHA-256 não reconstrói PDF; metadados mantêm-se até eliminação ou TTL.',
  'legal.terms.s4.title': '4. Responsabilidades do utilizador e arquivo legal',
  'legal.terms.s4.body':
    'É o único responsável pela exatidão de dados de transporte, descrições, pesos, referências aduaneiras e partes introduzidas pelos utilizadores. Deve configurar arquivo e retenção segundo regras fiscais, contabilísticas e de transporte belgas (incluindo retenção plurianual), transferir e fazer cópia dos PDF, e garantir documentação válida em controlos (digital ou papel).\n\nProteja credenciais, códigos de adesão e acesso dispatcher. Planos, testes e faturação em Definições → Faturação. Podemos suspender por abuso, risco de segurança ou falta de pagamento.',
  'legal.terms.s5.title': '5. Privacidade, segurança, lei aplicável e responsabilidade',
  'legal.terms.s5.body':
    'Tratamos dados pessoais (motoristas, contactos, assinaturas, auditoria de localização) ao abrigo do RGPD e da lei belga de 30 de julho de 2018. Ver #privacy. Não vendemos os seus dados. Pode haver divulgação a parceiros via produto, subcontratantes ou autoridades quando legalmente exigido (ex. polícia, alfândegas ou inspeção de mobilidade belgas).\n\nLei aplicável: direito belga. Os litígios submetem-se ao tribunal da empresa (Ondernemingsrechtbank / Tribunal de l\'entreprise) de [o seu distrito judicial, ex. Antuérpia ou Turnhout], salvo regras imperativas de consumo.\n\nO serviço é prestado com diligência razoável. Salvo onde a lei proíbe limitação, a responsabilidade agregada limita-se às taxas pagas nos doze meses anteriores à reclamação.',
};

export default termsPt;