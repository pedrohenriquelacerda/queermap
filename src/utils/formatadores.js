export function endereco(l) {
  const rua = [l.logradouro, l.numero].filter(Boolean).join(', ');
  const complemento = l.complemento ? ` – ${l.complemento}` : '';
  const bairro = l.bairro ? `, ${l.bairro}` : '';
  return `${rua}${complemento}${bairro} – ${l.cidade}/${l.uf}`;
}

export function linkTelefone(telefone) {
  const digitos = String(telefone ?? '').replace(/\D/g, '');
  return digitos ? `tel:${digitos}` : null;
}

export function linkWhatsapp(whatsapp) {
  const digitos = String(whatsapp ?? '').replace(/\D/g, '');
  if (!digitos) return null;
  return `https://wa.me/${digitos.startsWith('55') ? digitos : `55${digitos}`}`;
}

export function urlSegura(valor) {
  try {
    const url = new URL(valor);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

export function linkComoChegar(l) {
  const destino = `${l.latitude},${l.longitude}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino)}`;
}

const formatoData = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'America/Sao_Paulo',
});

export function data(valor) {
  return valor ? formatoData.format(new Date(valor)) : '';
}

const formatoDataHora = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
});

export function dataHora(valor) {
  return valor ? formatoDataHora.format(new Date(valor)) : '';
}

// Rótulos do histórico de ações; uma ação sem rótulo aparece com o próprio código.
const ROTULOS_ACAO = {
  'sessao.entrar': 'Entrou no painel',
  'sessao.sair': 'Saiu do painel',
  'sessao.falha_2fa': 'Errou o código da verificação em duas etapas',
  '2fa.ativar': 'Ativou a verificação em duas etapas',
  'conta.trocar_senha': 'Trocou a própria senha',
  'admin.criar': 'Criou uma conta da equipe',
  'admin.atualizar': 'Editou uma conta da equipe',
  'admin.redefinir_senha': 'Redefiniu a senha de uma conta',
  'admin.redefinir_2fa': 'Redefiniu a verificação em duas etapas de uma conta',
  'admin.excluir': 'Excluiu uma conta que nunca foi usada',
  'local.criar': 'Cadastrou um local',
  'local.atualizar': 'Editou um local',
  'local.publicar': 'Publicou um local',
  'local.despublicar': 'Tirou um local do mapa',
  'local.arquivar': 'Arquivou um local',
  'local.restaurar': 'Restaurou um local arquivado',
  'local.apagar': 'Excluiu um local',
  'categoria.criar': 'Criou um tipo de serviço',
  'categoria.atualizar': 'Editou um tipo de serviço',
  'categoria.reordenar': 'Reordenou os tipos de serviço',
  'caracteristica.criar': 'Criou uma característica',
  'caracteristica.atualizar': 'Editou uma característica',
  'cor.criar': 'Salvou uma cor personalizada',
  'cor.excluir': 'Removeu uma cor personalizada',
  'canal_denuncia.criar': 'Cadastrou um canal de denúncia',
  'canal_denuncia.atualizar': 'Editou um canal de denúncia',
  'pagina.atualizar': 'Editou o texto de uma página do site',
  'envio.ler': 'Abriu um envio pela primeira vez',
  'envio.situacao': 'Mudou a situação de um envio',
  'envio.anotar': 'Editou as anotações de um envio',
  'envio.sinalizar': 'Mudou a sinalização de um envio',
};

export function acaoAuditoria(codigo) {
  return ROTULOS_ACAO[codigo] ?? codigo;
}

const ROTULOS_ENTIDADE = {
  Admin: 'Conta',
  Local: 'Local',
  Envio: 'Envio',
  categoria: 'Tipo de serviço',
  caracteristica: 'Característica',
  CanalDenuncia: 'Canal de denúncia',
  CorPersonalizada: 'Cor personalizada',
  Pagina: 'Página do site',
};

export function entidadeAuditoria(entidade) {
  return ROTULOS_ENTIDADE[entidade] ?? entidade;
}

// Para usar como classe CSS: só letras minúsculas, números e hífen.
export function classeSegura(texto) {
  return String(texto ?? '').replace(/[^a-z0-9-]/g, '');
}

export function classeCategoria(categoria) {
  return `marcador--${classeSegura(categoria.icone || categoria.slug)}`;
}

// Texto em minúsculas e sem acentos, para busca.
export function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export function jsonSeguro(valor) {
  return JSON.stringify(valor).replace(/</g, '\\u003c');
}
