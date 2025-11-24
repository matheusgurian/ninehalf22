/**
 * ARQUIVO DE TIPOS GLOBAIS
 * Centraliza todas as interfaces do sistema para evitar dependências circulares.
 */

// --- TIPOS DE DADOS (SCHEMA) ---

export type Tanque = {
  id: string; 
  name: string; 
  location: string; 
  volume: number; 
  currentLoad?: number;
  occupancyRate?: number;
  createdAt?: string;
  updatedAt?: string;
  // Legado
  comprimento?: number;
  largura?: number; 
  profundidade?: number; 
  status?: 'ativo' | 'manutencao' | 'inativo';
  tipo?: 'concreto' | 'fibra' | 'terra' | 'outro';
};

export type Peixe = {
  id: string; 
  marca?: string;
  modelo?: string;
  cor?: string;
  tamanho?: string;
  preco?: string;
  imagem?: string;
  // Legado
  nomePopular: string; 
  nomeCientifico: string; 
  familia: string;
  temperaturaIdeal: string; 
  phIdeal: string; 
  observacoes?: string;
  oxigenioIdeal?: string;
  salinidadeIdeal?: string;
  dietaRecomendada?: string;
  cicloVida?: string;
};

export type Lote = {
  id: string; 
  nomeLote: string; 
  quantidade: number;
  quantidadeInicial: number;
  
  productId?: string;
  marca?: string;
  modelo?: string;
  cor?: string;
  tamanho?: string;
  
  custoUnitario?: number;
  precoVenda?: number;
  
  fornecedor: string; 
  tanqueId: string;
  tanqueNome: string; 
  dataInicio: string; 
  dataEstimadaColheita?: string;
  observacoes?: string;
  status?: 'ativo' | 'colhido' | 'transferido' | 'doente';

  // Legado
  especie: string; 
  pesoInicialMedio: number;
  comprimentoInicialMedio?: number;
  faseCultivo?: 'alevinagem' | 'recria' | 'engorda' | 'terminacao';
  createdAt?: string;
  updatedAt?: string;
};

export type AlimentacaoRegistro = {
  id: string; 
  data: string; 
  loteId: string; 
  loteNome: string;
  
  servico?: string;
  nivelSujeira?: number;
  quantidadeFornecida: number;
  custoRacao?: number;
  
  // Legado
  sobrasEstimadas: number;
  biomassaCalculada: number; 
  taxaAlimentarAplicada: number;
  tipoRacao?: string;
  frequenciaAlimentacao?: number;
  conversaoAlimentar?: number;
  observacoes?: string;
};

export type BiometriaRegistro = {
  id: string; 
  data: string; 
  loteId: string; 
  loteNome: string;
  
  reprovados?: number;
  taxaAprovacao?: number;
  scoreCondicao?: number;
  condicaoCaixa?: string;
  itemsInspecionados?: number;
  
  // Legado
  mortalidadeRegistrada: number; 
  pesoMedioCalculado: number; 
  biomassaTotalEstimada: number;
  observacoes?: string;
  comprimentoMedio?: number;
  taxaCrescimentoDiario?: number;
  conversaoAlimentar?: number;
  uniformidade?: number;
  sobrevivencia?: number;
  quantidadePeixesInicial?: number;
  quantidadePeixesAtual?: number;
  racaoConsumida?: number;
};

export type PedidoItem = {
  id: string;
  modelo: string;
  marca: string;
  tamanho: string;
  preco: number;
  quantidade: number;
};

export type Pedido = {
  id: string;
  cliente: string;
  produto: string;
  quantidade: number;
  valor: number;
  status: 'pendente' | 'processando' | 'concluido' | 'cancelado';
  dataEntrega: string;
  timestamp: number;
  createdAt?: string;
  updatedAt?: string;
  
  items?: PedidoItem[];
  loteId?: string;
  
  telefoneCliente?: string;
  emailCliente?: string;
  enderecoEntrega?: string;
  observacoes?: string;
  prioridade?: 'baixa' | 'media' | 'alta';
  
  // Legado
  especie?: string;
  tamanho?: string;
  formaPagamento?: 'dinheiro' | 'cartao' | 'transferencia' | 'pix';
  statusPagamento?: 'pendente' | 'pago' | 'parcial';
};

// --- TIPOS DE NAVEGAÇÃO ---

export type RootStackParamList = {
  Home: undefined; 
  Login: undefined; 
  Register: undefined; 
  Dashboard: undefined;
  Perfil: { userId?: string }; 
  Tanques: undefined; 
  Lotes: undefined; 
  Peixes: undefined;
  Alimentacao: undefined; 
  Biometria: undefined; 
  Relatorios: undefined;
  ListaUsuarios: undefined;
  Pedidos: undefined;
};