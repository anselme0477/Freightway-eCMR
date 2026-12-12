import type { Dict } from '../locales/en';
import type { MarketingLegalKey } from './keys';

const pt: Pick<Dict, MarketingLegalKey> = {
  'faq.title': 'Perguntas frequentes',
  'faq.q1': 'O que é o FreightWay CMR?',
  'faq.a1':
    'O FreightWay é uma aplicação web para fluxos e-CMR: os dispatchers criam e atribuem remessas, os motoristas captam assinaturas e fotos, e exporta PDFs com ligações de track e verify para controlos na estrada.',
  'faq.q2': 'Como é que os motoristas se juntam à minha empresa?',
  'faq.a2':
    'Um proprietário ou dispatcher adiciona o e-mail do motorista em Equipa e partilha o código de adesão. O motorista inicia sessão no portal Motorista e introduz o código uma vez.',
  'faq.q3': 'O que são track e verify?',
  'faq.a3':
    'Track mostra um estado limitado da remessa por referência ou código. Verify confirma que um PDF transferido ainda corresponde à impressão digital guardada na exportação.',
  'faq.q4': 'Onde ficam armazenados os meus dados?',
  'faq.a4':
    'Os dados operacionais estão no seu espaço FreightWay (PostgreSQL alojado). As fotos usam staging RGPD privado (por tempo limitado) em todos os planos; Pro e Enterprise podem enviar exportações para o seu webhook HTTPS. Os PDFs são gerados nos seus dispositivos — guardamos impressões digitais, não os ficheiros PDF. Ver Definições → Arquivo.',
  'faq.q5': 'Como faço upgrade ou cancelo?',
  'faq.a5':
    'Planos e faturação em Definições → Faturação. Ajuda de conta, privacidade ou técnica: admin@freightway.eu.',
  'faq.q6': 'Guardam todos os meus CMR e fotos durante anos?',
  'faq.a6':
    'Não. O FreightWay serve a operação diária e integridade, não como arquivo legal único de 7–10 anos. Transfira e faça cópia dos PDFs, use webhook ou arquivo local no Pro+ e cumpra a retenção aplicável. Metadados e impressões SHA-256 podem ser guardados mais tempo conforme os termos.',
  'faq.q7': 'Que tipo de assinaturas eletrónicas utilizam?',
  'faq.a7':
    'As partes assinam na app; a assinatura fica na remessa. É prova de intenção na plataforma, não assinatura eIDAS qualificada automática salvo integração de um prestador qualificado.',
  'faq.q8': 'Os motoristas podem trabalhar com má ligação?',
  'faq.a8':
    'O módulo motorista suporta fila e sincronização quando a rede regressa (Plus e superiores, incluído no teste). Devem exportar ou partilhar PDFs para controlos.',
  'faq.q9': 'O que mudam os planos de subscrição?',
  'faq.a9':
    'Todos incluem painel dispatcher e viagens. Plus: portal motorista, fotos de danos, sync offline, ESG. Pro: arquivo webhook, Google Calendar, export UBL por e-mail, etc. Enterprise: denúncias, Peppol, importação PDF, branding PDF. Limites e preços em Definições → Faturação.',
  'faq.q10': 'Como começo como dispatcher?',
  'faq.a10':
    'Inicie sessão, abra o painel, crie ou atribua uma remessa. Partilhe o código em Equipa. Após recolha e entrega, recolha assinaturas, exporte o PDF e use track ou verify se necessário.',
  'legal.privacy.title': 'Aviso de privacidade',
  'legal.privacy.updated':
    'Última atualização: dezembro de 2025. Rascunho de produto — faça rever pelo seu advogado antes de uso jurídico.',
  'legal.privacy.s1.title': 'Quem somos',
  'legal.privacy.s1.body':
    'O FreightWay CMR destina-se a transportadores rodoviários e dispatchers na UE. Privacidade: admin@freightway.eu.',
  'legal.privacy.s2.title': 'Dados que tratamos',
  'legal.privacy.s2.body':
    'Tratamos conta, campos CMR/remessa, assinaturas, eventos GPS de auditoria que ativar, documentos carregados e metadados de faturação. Track/verify públicos só expõem o que o dispatcher selou para controlo rodoviário.',
  'legal.privacy.s3.title': 'Os seus direitos',
  'legal.privacy.s3.body':
    'Ao abrigo do RGPD pode pedir acesso, retificação, exportação ou apagamento. Escreva para admin@freightway.eu; respondemos nos prazos legais.',
};

export default pt;