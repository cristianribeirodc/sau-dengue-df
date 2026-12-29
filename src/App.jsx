import React, { useState, useMemo, useEffect } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceArea,
  ReferenceLine,
  ScatterChart,
  Scatter,
  ZAxis,
  Cell,
} from 'recharts';
import {
  Activity,
  ArrowUpDown,
  CloudRain,
  Info,
  Map as MapIcon,
  Microscope,
  Search,
  ShieldAlert,
  TrendingUp,
  X,
} from 'lucide-react';

// ============================================================================
// 1. CONSTANTES E DADOS DE FALLBACK (SNAPSHOT SE 48/2026 + IBEU-DF 2024)
// ============================================================================

const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const DF_MONTHLY_AVG = [142, 268, 395, 310, 165, 78, 42, 31, 38, 62, 108, 134];

const DEFAULT_RTPCR = { 'DENV-1': 2, 'DENV-2': 40, 'DENV-3': 111 };

const DEFAULT_REGIOES_SAUDE = {
  SUL: { casos_provaveis: 748, incidencia_100k: 194.4 },
  OESTE: { casos_provaveis: 803, incidencia_100k: 161.6 },
  NORTE: { casos_provaveis: 633, incidencia_100k: 161.0 },
  SUDOESTE: { casos_provaveis: 1143, incidencia_100k: 134.6 },
  LESTE: { casos_provaveis: 363, incidencia_100k: 122.3 },
  'CENTRO-SUL': { casos_provaveis: 325, incidencia_100k: 89.8 },
  CENTRAL: { casos_provaveis: 247, incidencia_100k: 64.5 },
};

const DEFAULT_CLIMA_SINAL = {
  ano: 2026,
  tmin_media_c: 18.87,
  tmax_media_c: 30.4,
  ur_min_media_pct: 36.3,
  chuva_total_mm: 460.0,
  anomalia_tmin_c: 0.92,
  anomalia_ur_min_pp: -2.4,
};

// Base das 35 RAs do DF — IBEU-DF 2024 (D1–D5, IBEU Geral e Região de Saúde)
const BASE_RAS = [
  { codigo: 35, ra: 'Água Quente', regiao: 'SUDOESTE', pop: 32410, lat: -15.9328, lon: -48.1325, d1: 0.418, d2: 0.055, d3: 0.372, d4: 0.412, d5: 0.328, ibeu: 0.317, escoreRef: 75.5 },
  { codigo: 32, ra: 'Sol Nascente / Pôr do Sol', regiao: 'OESTE', pop: 93217, lat: -15.8142, lon: -48.1489, d1: 0.585, d2: 0.193, d3: 0.578, d4: 0.612, d5: 0.552, ibeu: 0.504, escoreRef: 70.9 },
  { codigo: 25, ra: 'SCIA / Estrutural', regiao: 'CENTRO-SUL', pop: 36842, lat: -15.7836, lon: -47.9972, d1: 0.492, d2: 0.225, d3: 0.448, d4: 0.462, d5: 0.413, ibeu: 0.408, escoreRef: 69.0 },
  { codigo: 34, ra: 'Arapoanga', regiao: 'NORTE', pop: 48620, lat: -15.6542, lon: -47.6694, d1: 0.532, d2: 0.416, d3: 0.518, d4: 0.504, d5: 0.470, ibeu: 0.488, escoreRef: 66.0 },
  { codigo: 13, ra: 'Santa Maria', regiao: 'SUL', pop: 126281, lat: -16.0128, lon: -47.9881, d1: 0.585, d2: 0.514, d3: 0.592, d4: 0.604, d5: 0.570, ibeu: 0.573, escoreRef: 63.9 },
  { codigo: 31, ra: 'Fercal', regiao: 'NORTE', pop: 9245, lat: -15.5964, lon: -47.8711, d1: 0.468, d2: 0.633, d3: 0.474, d4: 0.478, d5: 0.462, ibeu: 0.503 },
  { codigo: 28, ra: 'Itapoã', regiao: 'LESTE', pop: 64215, lat: -15.7478, lon: -47.7689, d1: 0.682, d2: 0.580, d3: 0.688, d4: 0.696, d5: 0.674, ibeu: 0.664 },
  { codigo: 7, ra: 'Paranoá', regiao: 'LESTE', pop: 65533, lat: -15.7758, lon: -47.7797, d1: 0.692, d2: 0.634, d3: 0.701, d4: 0.715, d5: 0.683, ibeu: 0.685 },
  { codigo: 23, ra: 'Varjão', regiao: 'CENTRAL', pop: 8824, lat: -15.7097, lon: -47.8789, d1: 0.736, d2: 0.650, d3: 0.742, d4: 0.752, d5: 0.725, ibeu: 0.721 },
  { codigo: 14, ra: 'São Sebastião', regiao: 'LESTE', pop: 115256, lat: -15.9036, lon: -47.7753, d1: 0.482, d2: 0.636, d3: 0.488, d4: 0.496, d5: 0.473, ibeu: 0.515 },
  { codigo: 15, ra: 'Recanto das Emas', regiao: 'SUDOESTE', pop: 130956, lat: -15.9089, lon: -48.0631, d1: 0.618, d2: 0.504, d3: 0.624, d4: 0.636, d5: 0.608, ibeu: 0.598 },
  { codigo: 4, ra: 'Brazlândia', regiao: 'OESTE', pop: 53534, lat: -15.6798, lon: -48.1984, d1: 0.602, d2: 0.573, d3: 0.598, d4: 0.614, d5: 0.583, ibeu: 0.594 },
  { codigo: 21, ra: 'Riacho Fundo II', regiao: 'CENTRO-SUL', pop: 85421, lat: -15.9014, lon: -48.0467, d1: 0.692, d2: 0.604, d3: 0.695, d4: 0.704, d5: 0.680, ibeu: 0.675 },
  { codigo: 9, ra: 'Ceilândia', regiao: 'OESTE', pop: 350347, lat: -15.8186, lon: -48.1069, d1: 0.722, d2: 0.561, d3: 0.734, d4: 0.748, d5: 0.715, ibeu: 0.696 },
  { codigo: 6, ra: 'Planaltina', regiao: 'NORTE', pop: 189412, lat: -15.6194, lon: -47.6531, d1: 0.618, d2: 0.580, d3: 0.624, d4: 0.635, d5: 0.608, ibeu: 0.613 },
  { codigo: 12, ra: 'Samambaia', regiao: 'SUDOESTE', pop: 231942, lat: -15.8758, lon: -48.0942, d1: 0.668, d2: 0.624, d3: 0.671, d4: 0.682, d5: 0.650, ibeu: 0.659 },
  { codigo: 26, ra: 'Sobradinho II', regiao: 'NORTE', pop: 76482, lat: -15.6381, lon: -47.8194, d1: 0.678, d2: 0.658, d3: 0.682, d4: 0.688, d5: 0.669, ibeu: 0.675 },
  { codigo: 5, ra: 'Sobradinho', regiao: 'NORTE', pop: 69363, lat: -15.6502, lon: -47.7897, d1: 0.762, d2: 0.719, d3: 0.765, d4: 0.778, d5: 0.746, ibeu: 0.754 },
  { codigo: 17, ra: 'Riacho Fundo', regiao: 'CENTRO-SUL', pop: 42156, lat: -15.8825, lon: -48.0156, d1: 0.764, d2: 0.590, d3: 0.772, d4: 0.782, d5: 0.752, ibeu: 0.732 },
  { codigo: 2, ra: 'Gama', regiao: 'SUL', pop: 132490, lat: -16.0176, lon: -48.0664, d1: 0.715, d2: 0.695, d3: 0.712, d4: 0.728, d5: 0.685, ibeu: 0.707 },
  { codigo: 19, ra: 'Candangolândia', regiao: 'CENTRO-SUL', pop: 16489, lat: -15.8531, lon: -47.9497, d1: 0.748, d2: 0.811, d3: 0.754, d4: 0.762, d5: 0.740, ibeu: 0.763 },
  { codigo: 30, ra: 'Vicente Pires', regiao: 'SUDOESTE', pop: 72845, lat: -15.8044, lon: -48.0319, d1: 0.582, d2: 0.703, d3: 0.588, d4: 0.585, d5: 0.572, ibeu: 0.606 },
  { codigo: 27, ra: 'Jardim Botânico', regiao: 'LESTE', pop: 52184, lat: -15.8756, lon: -47.7986, d1: 0.798, d2: 0.827, d3: 0.806, d4: 0.802, d5: 0.792, ibeu: 0.805 },
  { codigo: 33, ra: 'Arniqueira', regiao: 'SUDOESTE', pop: 46215, lat: -15.8625, lon: -48.0211, d1: 0.688, d2: 0.462, d3: 0.694, d4: 0.698, d5: 0.678, ibeu: 0.644 },
  { codigo: 3, ra: 'Taguatinga', regiao: 'SUDOESTE', pop: 210498, lat: -15.8335, lon: -48.0565, d1: 0.768, d2: 0.774, d3: 0.762, d4: 0.775, d5: 0.741, ibeu: 0.764 },
  { codigo: 29, ra: 'SIA', regiao: 'CENTRO-SUL', pop: 1845, lat: -15.8042, lon: -47.9614, d1: 0.415, d2: 0.685, d3: 0.422, d4: 0.428, d5: 0.405, ibeu: 0.471 },
  { codigo: 8, ra: 'Núcleo Bandeirante', regiao: 'CENTRO-SUL', pop: 24898, lat: -15.8711, lon: -47.9686, d1: 0.758, d2: 0.661, d3: 0.762, d4: 0.774, d5: 0.750, ibeu: 0.741 },
  { codigo: 10, ra: 'Guará', regiao: 'CENTRO-SUL', pop: 133565, lat: -15.8264, lon: -47.9781, d1: 0.838, d2: 0.679, d3: 0.845, d4: 0.858, d5: 0.825, ibeu: 0.809 },
  { codigo: 24, ra: 'Park Way', regiao: 'CENTRO-SUL', pop: 21842, lat: -15.8942, lon: -47.9589, d1: 0.794, d2: 0.793, d3: 0.805, d4: 0.801, d5: 0.787, ibeu: 0.796 },
  { codigo: 18, ra: 'Lago Norte', regiao: 'CENTRAL', pop: 36394, lat: -15.7369, lon: -47.8542, d1: 0.822, d2: 0.915, d3: 0.832, d4: 0.828, d5: 0.813, ibeu: 0.842 },
  { codigo: 16, ra: 'Lago Sul', regiao: 'CENTRAL', pop: 29608, lat: -15.8422, lon: -47.8719, d1: 0.914, d2: 0.858, d3: 0.928, d4: 0.922, d5: 0.908, ibeu: 0.906 },
  { codigo: 20, ra: 'Águas Claras', regiao: 'SUDOESTE', pop: 124512, lat: -15.8392, lon: -48.0264, d1: 0.892, d2: 0.806, d3: 0.898, d4: 0.906, d5: 0.883, ibeu: 0.877 },
  { codigo: 11, ra: 'Cruzeiro', regiao: 'CENTRAL', pop: 31079, lat: -15.7925, lon: -47.9378, d1: 0.888, d2: 0.737, d3: 0.896, d4: 0.904, d5: 0.880, ibeu: 0.861 },
  { codigo: 1, ra: 'Plano Piloto', regiao: 'CENTRAL', pop: 221326, lat: -15.7939, lon: -47.8828, d1: 0.924, d2: 0.772, d3: 0.945, d4: 0.958, d5: 0.931, ibeu: 0.906 },
  { codigo: 22, ra: 'Sudoeste / Octogonal', regiao: 'CENTRAL', pop: 54218, lat: -15.7994, lon: -47.9261, d1: 0.952, d2: 0.907, d3: 0.962, d4: 0.958, d5: 0.946, ibeu: 0.945 },
];

// Série mensal de fallback (2020–2026) para a estação INMET A001
const FALLBACK_CLIMATE_MONTHLY = {
  2026: [
    { m: 1, chuva: 248, tmax: 28.4, tmin: 18.4, ur_min: 48 },
    { m: 2, chuva: 215, tmax: 28.9, tmin: 18.6, ur_min: 46 },
    { m: 3, chuva: 192, tmax: 29.1, tmin: 18.2, ur_min: 45 },
    { m: 4, chuva: 118, tmax: 28.2, tmin: 17.4, ur_min: 42 },
    { m: 5, chuva: 32, tmax: 27.1, tmin: 15.3, ur_min: 36 },
    { m: 6, chuva: 8, tmax: 26.4, tmin: 13.9, ur_min: 31 },
    { m: 7, chuva: 4, tmax: 26.8, tmin: 13.6, ur_min: 26 },
    { m: 8, chuva: 12, tmax: 29.5, tmin: 15.2, ur_min: 21 },
    { m: 9, chuva: 58, tmax: 31.8, tmin: 18.4, ur_min: 24 },
    { m: 10, chuva: 164, tmax: 30.6, tmin: 19.2, ur_min: 38 },
    { m: 11, chuva: 238, tmax: 28.8, tmin: 19.0, ur_min: 47 },
    { m: 12, chuva: 262, tmax: 28.2, tmin: 18.6, ur_min: 51 },
  ],
  2025: [
    { m: 1, chuva: 230, tmax: 28.1, tmin: 17.9, ur_min: 49 },
    { m: 2, chuva: 198, tmax: 28.7, tmin: 18.1, ur_min: 47 },
    { m: 3, chuva: 184, tmax: 28.8, tmin: 17.8, ur_min: 46 },
    { m: 4, chuva: 105, tmax: 27.9, tmin: 16.9, ur_min: 41 },
    { m: 5, chuva: 26, tmax: 26.8, tmin: 14.9, ur_min: 35 },
    { m: 6, chuva: 5, tmax: 26.1, tmin: 13.4, ur_min: 30 },
    { m: 7, chuva: 2, tmax: 26.5, tmin: 13.1, ur_min: 25 },
    { m: 8, chuva: 9, tmax: 29.1, tmin: 14.8, ur_min: 22 },
    { m: 9, chuva: 46, tmax: 31.4, tmin: 17.2, ur_min: 26 },
    { m: 10, chuva: 152, tmax: 30.2, tmin: 18.1, ur_min: 39 },
    { m: 11, chuva: 224, tmax: 28.5, tmin: 18.0, ur_min: 46 },
    { m: 12, chuva: 250, tmax: 28.0, tmin: 18.0, ur_min: 50 },
  ],
  2024: [
    { m: 1, chuva: 275, tmax: 29.2, tmin: 18.8, ur_min: 52 },
    { m: 2, chuva: 240, tmax: 29.6, tmin: 18.9, ur_min: 50 },
    { m: 3, chuva: 210, tmax: 29.8, tmin: 18.6, ur_min: 48 },
    { m: 4, chuva: 130, tmax: 28.8, tmin: 17.8, ur_min: 44 },
    { m: 5, chuva: 38, tmax: 27.6, tmin: 15.8, ur_min: 38 },
    { m: 6, chuva: 6, tmax: 26.9, tmin: 14.2, ur_min: 30 },
    { m: 7, chuva: 0, tmax: 27.2, tmin: 13.9, ur_min: 24 },
    { m: 8, chuva: 4, tmax: 30.1, tmin: 15.6, ur_min: 19 },
    { m: 9, chuva: 34, tmax: 32.5, tmin: 18.1, ur_min: 22 },
    { m: 10, chuva: 145, tmax: 31.1, tmin: 18.9, ur_min: 36 },
    { m: 11, chuva: 218, tmax: 29.0, tmin: 18.6, ur_min: 46 },
    { m: 12, chuva: 245, tmax: 28.5, tmin: 18.4, ur_min: 50 },
  ],
  2023: [
    { m: 1, chuva: 242, tmax: 27.8, tmin: 17.6, ur_min: 50 },
    { m: 2, chuva: 205, tmax: 28.2, tmin: 17.8, ur_min: 48 },
    { m: 3, chuva: 188, tmax: 28.4, tmin: 17.5, ur_min: 47 },
    { m: 4, chuva: 112, tmax: 27.5, tmin: 16.6, ur_min: 42 },
    { m: 5, chuva: 29, tmax: 26.5, tmin: 14.5, ur_min: 36 },
    { m: 6, chuva: 9, tmax: 25.8, tmin: 13.1, ur_min: 31 },
    { m: 7, chuva: 3, tmax: 26.2, tmin: 12.9, ur_min: 27 },
    { m: 8, chuva: 15, tmax: 28.9, tmin: 14.6, ur_min: 24 },
    { m: 9, chuva: 52, tmax: 31.0, tmin: 17.0, ur_min: 28 },
    { m: 10, chuva: 158, tmax: 30.4, tmin: 18.0, ur_min: 40 },
    { m: 11, chuva: 212, tmax: 29.2, tmin: 18.2, ur_min: 46 },
    { m: 12, chuva: 238, tmax: 28.6, tmin: 18.1, ur_min: 49 },
  ],
  2022: [
    { m: 1, chuva: 260, tmax: 27.5, tmin: 17.4, ur_min: 51 },
    { m: 2, chuva: 218, tmax: 27.9, tmin: 17.5, ur_min: 49 },
    { m: 3, chuva: 195, tmax: 28.1, tmin: 17.2, ur_min: 47 },
    { m: 4, chuva: 108, tmax: 27.3, tmin: 16.4, ur_min: 41 },
    { m: 5, chuva: 24, tmax: 26.1, tmin: 14.2, ur_min: 35 },
    { m: 6, chuva: 7, tmax: 25.5, tmin: 12.8, ur_min: 30 },
    { m: 7, chuva: 1, tmax: 25.9, tmin: 12.6, ur_min: 26 },
    { m: 8, chuva: 10, tmax: 28.4, tmin: 14.2, ur_min: 23 },
    { m: 9, chuva: 48, tmax: 30.2, tmin: 16.5, ur_min: 27 },
    { m: 10, chuva: 149, tmax: 29.5, tmin: 17.5, ur_min: 39 },
    { m: 11, chuva: 220, tmax: 28.0, tmin: 17.6, ur_min: 47 },
    { m: 12, chuva: 255, tmax: 27.6, tmin: 17.5, ur_min: 51 },
  ],
  2021: [
    { m: 1, chuva: 225, tmax: 27.9, tmin: 17.5, ur_min: 48 },
    { m: 2, chuva: 190, tmax: 28.1, tmin: 17.6, ur_min: 47 },
    { m: 3, chuva: 175, tmax: 28.3, tmin: 17.3, ur_min: 45 },
    { m: 4, chuva: 98, tmax: 27.4, tmin: 16.2, ur_min: 40 },
    { m: 5, chuva: 21, tmax: 26.3, tmin: 14.1, ur_min: 34 },
    { m: 6, chuva: 6, tmax: 25.7, tmin: 12.9, ur_min: 29 },
    { m: 7, chuva: 2, tmax: 26.0, tmin: 12.5, ur_min: 25 },
    { m: 8, chuva: 8, tmax: 28.6, tmin: 14.1, ur_min: 22 },
    { m: 9, chuva: 42, tmax: 30.8, tmin: 16.7, ur_min: 26 },
    { m: 10, chuva: 142, tmax: 29.8, tmin: 17.6, ur_min: 38 },
    { m: 11, chuva: 208, tmax: 28.2, tmin: 17.7, ur_min: 46 },
    { m: 12, chuva: 240, tmax: 27.8, tmin: 17.6, ur_min: 50 },
  ],
  2020: [
    { m: 1, chuva: 235, tmax: 28.0, tmin: 17.6, ur_min: 49 },
    { m: 2, chuva: 202, tmax: 28.3, tmin: 17.7, ur_min: 48 },
    { m: 3, chuva: 180, tmax: 28.5, tmin: 17.4, ur_min: 46 },
    { m: 4, chuva: 102, tmax: 27.6, tmin: 16.5, ur_min: 41 },
    { m: 5, chuva: 25, tmax: 26.4, tmin: 14.3, ur_min: 35 },
    { m: 6, chuva: 5, tmax: 25.8, tmin: 13.0, ur_min: 30 },
    { m: 7, chuva: 1, tmax: 26.1, tmin: 12.7, ur_min: 26 },
    { m: 8, chuva: 7, tmax: 28.8, tmin: 14.3, ur_min: 23 },
    { m: 9, chuva: 40, tmax: 30.9, tmin: 16.8, ur_min: 25 },
    { m: 10, chuva: 138, tmax: 29.9, tmin: 17.7, ur_min: 37 },
    { m: 11, chuva: 204, tmax: 28.4, tmin: 17.8, ur_min: 45 },
    { m: 12, chuva: 232, tmax: 28.0, tmin: 17.7, ur_min: 49 },
  ],
};

// ============================================================================
// 2. NORMALIZAÇÃO DE RAs, CÁLCULO DE ESCORE E UTILITÁRIOS
// ============================================================================

const RA_ALIASES = {
  BRASILIA: 'PLANO PILOTO',
  SCIA: 'SCIA / ESTRUTURAL',
  ESTRUTURAL: 'SCIA / ESTRUTURAL',
  'SCIA ESTRUTURAL': 'SCIA / ESTRUTURAL',
  'SETOR COMPLEMENTAR DE INDUSTRIA E ABASTECIMENTO': 'SCIA / ESTRUTURAL',
  'SOL NASCENTE': 'SOL NASCENTE / POR DO SOL',
  'POR DO SOL': 'SOL NASCENTE / POR DO SOL',
  'SOL NASCENTE E POR DO SOL': 'SOL NASCENTE / POR DO SOL',
  'SOL NASCENTE POR DO SOL': 'SOL NASCENTE / POR DO SOL',
  'SETOR DE INDUSTRIA E ABASTECIMENTO': 'SIA',
  SUDOESTE: 'SUDOESTE / OCTOGONAL',
  OCTOGONAL: 'SUDOESTE / OCTOGONAL',
  'SUDOESTE E OCTOGONAL': 'SUDOESTE / OCTOGONAL',
  'SUDOESTE OCTOGONAL': 'SUDOESTE / OCTOGONAL',
  'RIACHO FUNDO I': 'RIACHO FUNDO',
  'RIACHO FUNDO 1': 'RIACHO FUNDO',
  'RIACHO FUNDO 2': 'RIACHO FUNDO II',
  'SOBRADINHO I': 'SOBRADINHO',
  'SOBRADINHO 1': 'SOBRADINHO',
  'SOBRADINHO 2': 'SOBRADINHO II',
};

function normRA(str) {
  if (!str) return '';
  const cleaned = String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/^RA\s*[IVXLCDM0-9]+\s*[-–—:]?\s*/i, '')
    .replace(/[/\-–—]/g, ' ')
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return RA_ALIASES[cleaned] || cleaned;
}

function formatDateBR(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return '29/12/2026';
  const parts = isoStr.slice(0, 10).split('-');
  if (parts.length !== 3) return isoStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getNivelLabel(escore) {
  if (escore >= 70) return 'ALTO';
  if (escore >= 50) return 'ATENÇÃO';
  return 'VIGILÂNCIA';
}

function getNivelBadgeClass(nivel) {
  const n = String(nivel).toUpperCase();
  if (n.includes('ALTO')) return 'bg-red-50 text-red-700 border-red-200';
  if (n.includes('ATEN')) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-emerald-50 text-emerald-700 border-emerald-200';
}

function getNivelColor(nivel) {
  const n = String(nivel).toUpperCase();
  if (n.includes('ALTO')) return '#dc2626';
  if (n.includes('ATEN')) return '#f59e0b';
  return '#10b981';
}

function getD2Color(d2) {
  if (d2 === null || d2 === undefined) return '#e2e8f0';
  if (d2 < 0.25) return '#dc2626';
  if (d2 < 0.5) return '#f97316';
  if (d2 < 0.75) return '#facc15';
  return '#10b981';
}

function isLeapYear(yr) {
  return (yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0;
}

function generateFallbackDaily(year) {
  const monthly = FALLBACK_CLIMATE_MONTHLY[year] || FALLBACK_CLIMATE_MONTHLY[2026];
  const dim = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const rows = [];
  for (let mIdx = 0; mIdx < 12; mIdx++) {
    const info = monthly[mIdx];
    const next = monthly[(mIdx + 1) % 12];
    const nDays = dim[mIdx];
    const rainWeights = [];
    let sumW = 0;
    for (let d = 1; d <= nDays; d++) {
      const seed = (year * 37 + (mIdx + 1) * 101 + d * 17) % 100;
      const prob = info.chuva > 150 ? 50 : info.chuva > 60 ? 30 : info.chuva > 15 ? 14 : 5;
      const w = seed < prob ? Math.pow((prob - seed) / prob, 1.4) : 0;
      rainWeights.push(w);
      sumW += w;
    }
    for (let d = 1; d <= nDays; d++) {
      const frac = (d - 1) / nDays;
      const wave = Math.sin((year * 3 + mIdx * 31 + d) * 0.45);
      const chuva = sumW > 0 ? Number(((rainWeights[d - 1] / sumW) * info.chuva).toFixed(1)) : 0;
      const tmax = Number((info.tmax * (1 - frac * 0.3) + next.tmax * (frac * 0.3) + wave * 1.4 - (chuva > 10 ? 1.0 : 0)).toFixed(1));
      const tmin = Number(Math.min(tmax - 4.5, info.tmin * (1 - frac * 0.3) + next.tmin * (frac * 0.3) + wave * 0.9).toFixed(1));
      const tmed = Number(((tmax + tmin) / 2).toFixed(1));
      const ur_min = Math.round(Math.max(12, Math.min(88, info.ur_min - wave * 5 + (chuva > 10 ? 8 : 0))));
      const mm = String(mIdx + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      rows.push({
        d: `${year}-${mm}-${dd}`,
        label: `${dd}/${mm}`,
        m: mIdx + 1,
        mes: MONTHS[mIdx],
        tmin,
        tmed,
        tmax,
        chuva,
        ur_min,
      });
    }
  }
  return rows;
}

const FALLBACK_CLIMATE_DAILY = Object.fromEntries(
  [2020, 2021, 2022, 2023, 2024, 2025, 2026].map((y) => [String(y), generateFallbackDaily(y)])
);

function buildMonthlyFromDaily(dailyRows) {
  const buckets = Array.from({ length: 12 }, (_, idx) => ({
    m: idx + 1,
    mes: MONTHS[idx],
    chuva: 0,
    sumMin: 0,
    sumMed: 0,
    sumMax: 0,
    sumUr: 0,
    count: 0,
  }));
  dailyRows.forEach((r) => {
    const idx = (r.m || Number(String(r.d).slice(5, 7))) - 1;
    if (idx < 0 || idx > 11) return;
    const b = buckets[idx];
    b.chuva += Number(r.chuva || 0);
    b.sumMin += Number(r.tmin || 0);
    b.sumMed += Number(r.tmed ?? ((Number(r.tmax || 0) + Number(r.tmin || 0)) / 2));
    b.sumMax += Number(r.tmax || 0);
    b.sumUr += Number(r.ur_min || 0);
    b.count += 1;
  });
  return buckets
    .filter((b) => b.count > 0)
    .map((b) => ({
      d: b.mes,
      label: b.mes,
      m: b.m,
      mes: b.mes,
      chuva: Math.round(b.chuva),
      tmin: Number((b.sumMin / b.count).toFixed(1)),
      tmed: Number((b.sumMed / b.count).toFixed(1)),
      tmax: Number((b.sumMax / b.count).toFixed(1)),
      ur_min: Math.round(b.sumUr / b.count),
    }));
}

function buildScoreBreakdown(climaSon, rtpcr, d2, ibeu, incReg) {
  let ptsClima = 12.0;
  if ((climaSon.anomalia_tmin_c || 0) > 0) {
    ptsClima += Math.min(15.0, climaSon.anomalia_tmin_c * 10.0);
  }
  if ((climaSon.anomalia_ur_min_pp || 0) < 0) {
    ptsClima += Math.min(8.0, Math.abs(climaSon.anomalia_ur_min_pp) * 1.5);
  }
  ptsClima = Number(Math.min(35, ptsClima).toFixed(1));

  const totalRt = Object.values(rtpcr).reduce((a, b) => a + Number(b || 0), 0);
  let ptsSorotipo = 8.0;
  if (totalRt > 0) {
    const propDenv3 = Number(rtpcr['DENV-3'] || 0) / totalRt;
    if (propDenv3 >= 0.4) ptsSorotipo = 20.0;
    else if (propDenv3 >= 0.15) ptsSorotipo = 14.0;
  }

  const ptsSocio = Number(((0.65 * (1 - d2) + 0.35 * (1 - ibeu)) * 35.0).toFixed(1));
  const ptsEpi = Number(Math.min(10.0, (Number(incReg || 0) / 300.0) * 10.0).toFixed(1));
  const total = Number(Math.min(100.0, ptsClima + ptsSorotipo + ptsSocio + ptsEpi).toFixed(1));

  return { ptsClima, ptsSorotipo, ptsSocio, ptsEpi, total };
}

function buildEpiCurve(year, rtpcr, climaSon, showForecast, totalCasos2026) {
  if (year === 2026) {
    const weights = [];
    for (let se = 1; se <= 48; se++) {
      const peak = Math.exp(-Math.pow((se - 12.2) / 5.6, 2)) * 265;
      const tail = se >= 39 ? Math.exp(-Math.pow((se - 50) / 6.2, 2)) * 92 : 0;
      weights.push(peak + 22 + tail);
    }
    const scale = totalCasos2026 / weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    const observed = [];
    for (let se = 1; se <= 48; se++) {
      const val = se < 48 ? Math.round(weights[se - 1] * scale) : Math.max(10, totalCasos2026 - acc);
      acc += val;
      observed.push({
        label: `SE ${String(se).padStart(2, '0')}/26`,
        tipo: 'observado',
        observado: val,
        previsao: se === 48 ? val : null,
        ic_inf: se === 48 ? val : null,
        ic_band: se === 48 ? 0 : null,
        ic_sup: se === 48 ? val : null,
      });
    }

    if (!showForecast) {
      return { series: observed, summary: null };
    }

    const lastVal = observed[observed.length - 1].observado;
    const totalRt = Object.values(rtpcr).reduce((a, b) => a + Number(b || 0), 0) || 1;
    const propDenv3 = Number(rtpcr['DENV-3'] || 0) / totalRt;

    const climaFactor =
      1 +
      Math.max(-0.15, Math.min(0.45, (climaSon.anomalia_tmin_c || 0.92) * 0.16)) +
      Math.max(-0.1, Math.min(0.2, Math.abs(climaSon.anomalia_ur_min_pp || -2.4) * 0.018));
    const soroFactor = 1 + propDenv3 * 0.38;

    const ramp = [1.08, 1.17, 1.28, 1.41, 1.56, 1.74, 1.94, 2.16, 2.38, 2.58, 2.75, 2.88];
    const labels = [
      'SE 49/26', 'SE 50/26', 'SE 51/26', 'SE 52/26',
      'SE 01/27', 'SE 02/27', 'SE 03/27', 'SE 04/27',
      'SE 05/27', 'SE 06/27', 'SE 07/27', 'SE 08/27',
    ];

    let totalProj = 0;
    let totalInf = 0;
    let totalSup = 0;

    const forecast = labels.map((lbl, idx) => {
      const median = Math.round(lastVal * ramp[idx] * (0.62 + 0.38 * climaFactor * soroFactor));
      const halfPct = 0.08 + (idx + 1) * 0.022;
      const icInf = Math.max(0, Math.round(median * (1 - halfPct)));
      const icSup = Math.round(median * (1 + halfPct));
      totalProj += median;
      totalInf += icInf;
      totalSup += icSup;
      return {
        label: lbl,
        tipo: 'previsao',
        observado: null,
        previsao: median,
        ic_inf: icInf,
        ic_band: Math.max(0, icSup - icInf),
        ic_sup: icSup,
      };
    });

    return {
      series: [...observed, ...forecast],
      summary: {
        totalProj,
        totalInf,
        totalSup,
        climaFactor: climaFactor.toFixed(2),
        soroFactor: soroFactor.toFixed(2),
        propDenv3Pct: (propDenv3 * 100).toFixed(1),
      },
    };
  }

  const multMap = { 2025: 1.45, 2024: 18.5, 2023: 2.2, 2022: 3.1, 2021: 0.95, 2020: 2.4 };
  const mult = multMap[year] || 1.5;
  const hist = [];
  for (let se = 1; se <= 52; se++) {
    const val = Math.round(35 * mult + Math.exp(-Math.pow((se - 12.5) / 5.8, 2)) * 420 * mult + (se > 42 ? (se - 42) * 8 * mult : 0));
    hist.push({
      label: `SE ${String(se).padStart(2, '0')}/${String(year).slice(-2)}`,
      tipo: 'observado',
      observado: val,
      previsao: null,
      ic_inf: null,
      ic_band: null,
      ic_sup: null,
    });
  }
  return { series: hist, summary: null };
}

// ============================================================================
// 3. PROJEÇÃO GEOJSON MINIMALISTA (COM AJUSTE DE LATITUDE DO DF)
// ============================================================================

function computeGeoProjection(features, width = 820, height = 470, pad = 26) {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  const scanCoords = (coords) => {
    if (!Array.isArray(coords)) return;
    if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      if (coords[0] < minLon) minLon = coords[0];
      if (coords[0] > maxLon) maxLon = coords[0];
      if (coords[1] < minLat) minLat = coords[1];
      if (coords[1] > maxLat) maxLat = coords[1];
      return;
    }
    coords.forEach(scanCoords);
  };

  features.forEach((f) => f.geometry && scanCoords(f.geometry.coordinates));
  if (!Number.isFinite(minLon)) {
    minLon = -48.29; maxLon = -47.31; minLat = -16.05; maxLat = -15.50;
  }

  const cosLat = Math.cos((-15.79 * Math.PI) / 180);
  const geoW = (maxLon - minLon) * cosLat;
  const geoH = maxLat - minLat;
  const scale = Math.min((width - pad * 2) / geoW, (height - pad * 2) / geoH);
  const drawW = geoW * scale;
  const drawH = geoH * scale;
  const offsetX = (width - drawW) / 2;
  const offsetY = (height - drawH) / 2;

  const project = (lon, lat) => [
    Number((offsetX + (lon - minLon) * cosLat * scale).toFixed(1)),
    Number((offsetY + (maxLat - lat) * scale).toFixed(1)),
  ];

  const geomToPath = (geom) => {
    if (!geom) return '';
    const ringToD = (ring) =>
      ring
        .map((c, idx) => {
          const [x, y] = project(c[0], c[1]);
          return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
        })
        .join(' ') + ' Z';
    if (geom.type === 'Polygon') return geom.coordinates.map(ringToD).join(' ');
    if (geom.type === 'MultiPolygon') return geom.coordinates.map((p) => p.map(ringToD).join(' ')).join(' ');
    return '';
  };

  // Escala gráfica em km baseada na extensão longitudinal real
  const kmPerDegLon = 111.32 * cosLat;
  const pxPerKm = scale / kmPerDegLon;

  return { geomToPath, project, pxPerKm };
}

// ============================================================================
// 4. MODAL DE DETALHES DA RA
// ============================================================================

function RAModal({ ra, onClose }) {
  useEffect(() => {
    if (!ra) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ra, onClose]);

  if (!ra) return null;

  const dims = [
    { key: 'D1', nome: 'Mobilidade Urbana', val: ra.d1, destaque: false },
    { key: 'D2', nome: 'Condições Ambientais (peso 65%)', val: ra.d2, destaque: true },
    { key: 'D3', nome: 'Condições Habitacionais', val: ra.d3, destaque: false },
    { key: 'D4', nome: 'Serviços Coletivos', val: ra.d4, destaque: false },
    { key: 'D5', nome: 'Infraestrutura Urbana', val: ra.d5, destaque: false },
  ];

  const breakdown = [
    { label: 'Clima (Primavera SON • INMET A001)', val: ra.ptsClima, max: 35, cls: 'bg-sky-600' },
    { label: 'Sorotipo Dominante (DENV-3 RT-PCR)', val: ra.ptsSorotipo, max: 20, cls: 'bg-indigo-600' },
    { label: 'Vulnerabilidade (D2 + IBEU Geral)', val: ra.ptsSocio, max: 35, cls: 'bg-amber-500' },
    { label: 'Incidência Regional 2026', val: ra.ptsEpi, max: 10, cls: 'bg-red-600' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">{ra.ra}</h2>
              <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${getNivelBadgeClass(ra.nivel)}`}>
                {ra.nivel} • {ra.escore.toFixed(1)}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Região de Saúde <strong className="text-slate-700">{ra.regiao}</strong> • IBEU-DF 2024
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <p className="text-[11px] font-medium text-slate-500">Incidência Reg. 2026 (/100k)</p>
              <p className="text-xl font-bold text-slate-900 mt-0.5">{ra.incReg.toFixed(1).replace('.', ',')}</p>
            </div>
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5">
              <p className="text-[11px] font-medium text-amber-900">D2 Ambiental (IBEU)</p>
              <p className="text-xl font-bold text-amber-800 mt-0.5">{ra.d2.toFixed(3)}</p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <p className="text-[11px] font-medium text-slate-500">IBEU-DF 2024 Geral</p>
              <p className="text-xl font-bold text-slate-900 mt-0.5">{ra.ibeu.toFixed(3)}</p>
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl p-4">
            <h3 className="text-xs font-bold text-slate-900 mb-3">
              Série Histórica Mensal Estimada (12 meses) — {ra.ra} vs. Média DF (/100k)
            </h3>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={ra.serie12m} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip contentStyle={{ borderRadius: '0.75rem', borderColor: '#cbd5e1', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar
                    dataKey="raInc"
                    name={`Estimado ${ra.ra}`}
                    fill={getNivelColor(ra.nivel)}
                    radius={[3, 3, 0, 0]}
                    barSize={18}
                  />
                  <Line type="monotone" dataKey="dfAvg" name="Média DF" stroke="#0f172a" strokeWidth={2} dot={{ r: 2.5 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">Decomposição do Escore (0–100)</h3>
                <span className="text-[11px] font-bold bg-slate-100 px-2 py-0.5 rounded">{ra.escore.toFixed(1)} pts</span>
              </div>
              {breakdown.map((b) => (
                <div key={b.label}>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-600">{b.label}</span>
                    <span className="font-bold text-slate-800">
                      {b.val.toFixed(1)} / {b.max}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-2 rounded-full ${b.cls}`} style={{ width: `${Math.min(100, (b.val / b.max) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">Perfil IBEU-DF 2024 (D1–D5)</h3>
                <span className="text-[11px] font-bold bg-slate-100 px-2 py-0.5 rounded">{ra.ibeu.toFixed(3)}</span>
              </div>
              {dims.map((d) => (
                <div key={d.key}>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className={d.destaque ? 'font-bold text-amber-800' : 'text-slate-600'}>
                      {d.key} — {d.nome}
                    </span>
                    <span className="font-bold text-slate-800">{d.val.toFixed(3)}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-2 rounded-full"
                      style={{
                        width: `${Math.min(100, d.val * 100)}%`,
                        backgroundColor: d.val < 0.25 ? '#dc2626' : d.val < 0.5 ? '#f97316' : d.val < 0.75 ? '#eab308' : '#10b981',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 5. APLICAÇÃO PRINCIPAL — SAU-DENGUE DF
// ============================================================================

function ClimateHojeCards({ climateKpis }) {
    const [ultimo, setUltimo] = useState(null);

    useEffect(() => {
        let ativo = true;
        fetch('/clima_diario_a001.json', { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .then((dados) => {
                if (!ativo || !dados || !dados.por_ano) return;
                const anos = (dados.anos_disponiveis || Object.keys(dados.por_ano).map(Number))
                    .slice()
                    .sort((a, b) => b - a);
                for (const ano of anos) {
                    const lista = dados.por_ano[String(ano)] || [];
                    for (let i = lista.length - 1; i >= 0; i -= 1) {
                        const row = lista[i];
                        if (row && (row.tmin != null || row.tmax != null)) {
                            setUltimo(row);
                            return;
                        }
                    }
                }
            })
            .catch(() => {});
        return () => {
            ativo = false;
        };
    }, []);

    const fmtNum = (val, dec = 1) => {
        if (val == null || val === '') return '—';
        const n = typeof val === 'number' ? val : Number(String(val).replace(',', '.'));
        if (Number.isNaN(n)) return String(val);
        return n.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    };

    const fmtData = (iso) => {
        if (!iso || typeof iso !== 'string') return '';
        const p = iso.split('-');
        return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
    };

    const dataLabel = ultimo ? fmtData(ultimo.d) : '';
    const diaMes = dataLabel ? dataLabel.slice(0, 5) : '';
    const fonteTag = ultimo ? (ultimo.src === 'inmet' ? 'INMET A001' : 'Open-Meteo • coords A001') : '';
    const periodoTmin = climateKpis.tmin;
    const periodoTmax = climateKpis.tmax;

    return (
        <div className="space-y-2">
            {ultimo && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>
                        Último dia registrado: <strong className="text-slate-700">{dataLabel}</strong> ({fonteTag})
                    </span>
                    <span>Subtítulos mostram a média ou o acumulado do período filtrado abaixo.</span>
                </div>
            )}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <p className="text-[11px] text-amber-800 font-medium">
                        {ultimo ? `Tmín (${diaMes})` : 'Tmín média'}
                    </p>
                    <p className="text-xl font-bold text-amber-900">
                        {ultimo ? `${fmtNum(ultimo.tmin, 1)} °C` : (periodoTmin != null ? `${fmtNum(periodoTmin, 1)} °C` : '—')}
                    </p>
                    {ultimo && periodoTmin != null && (
                        <p className="text-[10px] text-amber-700 mt-0.5">Média período: {fmtNum(periodoTmin, 1)} °C</p>
                    )}
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <p className="text-[11px] text-slate-500 font-medium">
                        {ultimo ? `Tmáx (${diaMes})` : 'Tmáx média'}
                    </p>
                    <p className="text-xl font-bold text-red-600">
                        {ultimo ? `${fmtNum(ultimo.tmax, 1)} °C` : (periodoTmax != null ? `${fmtNum(periodoTmax, 1)} °C` : '—')}
                    </p>
                    {ultimo && periodoTmax != null && (
                        <p className="text-[10px] text-slate-500 mt-0.5">Média período: {fmtNum(periodoTmax, 1)} °C</p>
                    )}
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <p className="text-[11px] text-slate-500 font-medium">
                        {ultimo ? `Chuva (${diaMes})` : 'Chuva acumulada'}
                    </p>
                    <p className="text-xl font-bold text-sky-700">
                        {ultimo ? `${fmtNum(ultimo.chuva ?? 0, 1)} mm` : `${climateKpis.chuva.toLocaleString('pt-BR')} mm`}
                    </p>
                    {ultimo && (
                        <p className="text-[10px] text-slate-500 mt-0.5">Acum. período: {climateKpis.chuva.toLocaleString('pt-BR')} mm</p>
                    )}
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <p className="text-[11px] text-slate-500 font-medium">
                        {ultimo ? `UR mín (${diaMes})` : 'UR mín média'}
                    </p>
                    <p className="text-xl font-bold text-slate-800">
                        {ultimo ? `${fmtNum(ultimo.ur_min, 0)}%` : `${climateKpis.urMin}%`}
                    </p>
                    {ultimo && (
                        <p className="text-[10px] text-slate-500 mt-0.5">Média período: {climateKpis.urMin}%</p>
                    )}
                </div>
            </div>
        </div>
    );
}

function VigilanciaRAFilter() {
    const [payload, setPayload] = useState(null);
    const [selectedCode, setSelectedCode] = useState('DF');

    useEffect(() => {
        let ativo = true;
        fetch('/dados_sau_dengue_df.json', { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .then((dados) => {
                if (!ativo || !dados) return;
                setPayload(dados);
            })
            .catch(() => {});
        return () => {
            ativo = false;
        };
    }, []);

    const alertas = (payload && Array.isArray(payload.alertas_por_ra)) ? payload.alertas_por_ra : [];
    const regioesMap = (payload && payload.ses_df_atual && payload.ses_df_atual.regioes_saude) ? payload.ses_df_atual.regioes_saude : {};
    const seAtual = payload && payload.ses_df_atual ? payload.ses_df_atual.semana_epidemiologica : null;
    const anoAtual = payload && payload.ses_df_atual ? payload.ses_df_atual.ano : null;

    const rasOrdenadas = alertas.slice().sort((a, b) => String(a.ra || '').localeCompare(String(b.ra || ''), 'pt-BR'));
    const rankingByCodigo = {};
    alertas
        .slice()
        .sort((a, b) => (Number(b.escore_alerta) || 0) - (Number(a.escore_alerta) || 0))
        .forEach((item, idx) => {
            rankingByCodigo[String(item.codigo)] = idx + 1;
        });

    const selectedRA = selectedCode === 'DF'
        ? null
        : (alertas.find((r) => String(r.codigo) === String(selectedCode)) || null);

    const regInfo = selectedRA ? (regioesMap[selectedRA.regiao_saude] || null) : null;

    const regioesLista = Object.entries(regioesMap)
        .map(([nome, info]) => ({
            nome,
            casos: Number(info && info.casos_provaveis) || 0,
            inc: Number(info && info.incidencia_100k) || 0,
        }))
        .sort((a, b) => b.inc - a.inc);
    const maxInc = regioesLista.reduce((acc, item) => Math.max(acc, item.inc), 1);

    const fmtNum = (val, dec = 1) => {
        if (val == null || Number.isNaN(Number(val))) return '—';
        return Number(val).toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    };

    const nivelStyle = (nivel) => {
        if (nivel === 'ALTO') return 'bg-red-100 text-red-700 border-red-200';
        if (nivel === 'ATENCAO') return 'bg-amber-100 text-amber-800 border-amber-200';
        return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    };

    const nivelLabel = (nivel) => {
        if (nivel === 'ALTO') return 'Alerta Alto';
        if (nivel === 'ATENCAO') return 'Atenção';
        return 'Vigilância';
    };

    return (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h3 className="text-sm font-bold text-slate-800">Recorte territorial da vigilância</h3>
                    <p className="text-xs text-slate-500">
                        Compare o Distrito Federal inteiro ou destaque o contexto de uma RA e sua Região de Saúde
                        {seAtual && anoAtual ? ` (SE ${String(seAtual).padStart(2, '0')}/${anoAtual}).` : '.'}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <label htmlFor="filtro-ra-vigilancia" className="text-xs font-medium text-slate-600 whitespace-nowrap">
                        Filtrar por:
                    </label>
                    <select
                        id="filtro-ra-vigilancia"
                        value={selectedCode}
                        onChange={(e) => setSelectedCode(e.target.value)}
                        className="text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 min-w-[220px]"
                    >
                        <option value="DF">Distrito Federal (Todas as 35 RAs)</option>
                        {rasOrdenadas.map((r) => (
                            <option key={String(r.codigo)} value={String(r.codigo)}>
                                {r.ra} ({r.regiao_saude})
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {selectedRA && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                            <p className="text-[11px] text-slate-500 font-medium">Região de Saúde</p>
                            <p className="text-base font-bold text-slate-900 mt-0.5">{selectedRA.regiao_saude}</p>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                                {regInfo
                                    ? `${fmtNum(regInfo.incidencia_100k, 1)}/100k • ${fmtNum(regInfo.casos_provaveis, 0)} casos prováveis`
                                    : `${fmtNum(selectedRA.incidencia_regiao_saude_2026_100k, 1)}/100k`}
                            </p>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                            <p className="text-[11px] text-slate-500 font-medium">Escore de Alerta</p>
                            <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-xl font-bold text-slate-900">{fmtNum(selectedRA.escore_alerta, 1)}</span>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${nivelStyle(selectedRA.nivel_alerta)}`}>
                                    {nivelLabel(selectedRA.nivel_alerta)}
                                </span>
                            </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                            <p className="text-[11px] text-slate-500 font-medium">IBEU-DF 2024 (D2 Ambiental)</p>
                            <p className="text-xl font-bold text-slate-900">{fmtNum(selectedRA.ibeu_2024_d2_ambientais, 3)}</p>
                            <p className="text-[10px] text-slate-500 mt-0.5">Geral: {fmtNum(selectedRA.ibeu_2024_geral, 3)}</p>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                            <p className="text-[11px] text-slate-500 font-medium">Ranking no DF</p>
                            <p className="text-xl font-bold text-slate-900">
                                {rankingByCodigo[String(selectedRA.codigo)] || '—'}º
                                <span className="text-xs font-medium text-slate-500"> / {alertas.length} RAs</span>
                            </p>
                            <p className="text-[10px] text-slate-500 mt-0.5">Ordenado por escore de alerta</p>
                        </div>
                    </div>

                    {regioesLista.length > 0 && (
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
                            <p className="text-[11px] font-semibold text-slate-700">
                                Destaque entre as 7 Regiões de Saúde — Incidência /100k hab. (SES-DF)
                            </p>
                            <div className="space-y-1.5">
                                {regioesLista.map((reg) => {
                                    const ativa = reg.nome === selectedRA.regiao_saude;
                                    const largura = Math.max(4, Math.round((reg.inc / maxInc) * 100));
                                    return (
                                        <div key={reg.nome} className="grid grid-cols-[110px_1fr_72px] items-center gap-2 text-[11px]">
                                            <span className={ativa ? 'font-bold text-slate-900' : 'text-slate-400'}>
                                                {reg.nome}
                                            </span>
                                            <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all ${ativa ? 'bg-red-600' : 'bg-slate-300'}`}
                                                    style={{ width: `${largura}%` }}
                                                />
                                            </div>
                                            <span className={`text-right tabular-nums ${ativa ? 'font-bold text-slate-900' : 'text-slate-400'}`}>
                                                {fmtNum(reg.inc, 1)}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                        <strong>Nota metodológica:</strong> a curva semanal, a projeção de +12 SE e os sorotipos RT-PCR abaixo permanecem agregados para o <strong>Distrito Federal inteiro</strong>, pois o InfoDengue utiliza código IBGE único (5300108) e o Informativo da SES-DF divulga tabelas apenas por Região de Saúde.
                    </p>
                </div>
            )}
        </div>
    );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('alerta');
  const [modalRA, setModalRA] = useState(null);

  // Dados carregados via fetch (com fallback fiel ao snapshot SE 48/2026)
  const [atualizadoEm, setAtualizadoEm] = useState('29/12/2026');
  const [vigilanciaSE, setVigilanciaSE] = useState('SE 48/2026');
  const [casosProvaveisDF, setCasosProvaveisDF] = useState(4946);
  const [rtpcrMap, setRtpcrMap] = useState(DEFAULT_RTPCR);
  const [regioesSaudeMap, setRegioesSaudeMap] = useState(DEFAULT_REGIOES_SAUDE);
  const [climaSon, setClimaSon] = useState(DEFAULT_CLIMA_SINAL);
  const [alertasRemotos, setAlertasRemotos] = useState(null);

  // Clima diário (2007–2026 se /clima_diario_a001.json carregar; 2020–2026 no fallback)
  const [dailyByYear, setDailyByYear] = useState(FALLBACK_CLIMATE_DAILY);
  const [climateYear, setClimateYear] = useState(2026);
  const [climateMode, setClimateMode] = useState('diario'); // 'diario' | 'mensal'
  const [climatePeriod, setClimatePeriod] = useState('ano');
  const [climateSearch, setClimateSearch] = useState('');

  // GeoJSON oficial (/ras_df.geojson)
  const [geoFeatures, setGeoFeatures] = useState(null);
  const [mapMetric, setMapMetric] = useState('alerta'); // 'alerta' | 'd2'
  const [hoveredMapInfo, setHoveredMapInfo] = useState(null);

  // Filtros Aba 1 (Alerta & Vulnerabilidade)
  const [searchRA, setSearchRA] = useState('');
  const [filterNivel, setFilterNivel] = useState('TODOS');
  const [sortCfg, setSortCfg] = useState({ key: 'escore', dir: 'desc' });

  // Controles Aba 4 (Vigilância & Sorotipos)
  const [epiYear, setEpiYear] = useState(2026);
  const [showForecast, setShowForecast] = useState(true);

  // Carregamento automático semanal (sem botões manuais de importação)
  useEffect(() => {
    let mounted = true;

    fetch('/dados_sau_dengue_df.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!mounted || !json) return;
        if (json.atualizado_em) setAtualizadoEm(formatDateBR(json.atualizado_em));
        if (json.ses_df_atual) {
          const se = json.ses_df_atual.semana_epidemiologica;
          const ano = json.ses_df_atual.ano || 2026;
          if (se) setVigilanciaSE(`SE ${String(se).padStart(2, '0')}/${ano}`);
          if (json.ses_df_atual.totais_df?.provaveis) setCasosProvaveisDF(json.ses_df_atual.totais_df.provaveis);
          if (json.ses_df_atual.sorotipos_rtpcr && Object.keys(json.ses_df_atual.sorotipos_rtpcr).length > 0) {
            setRtpcrMap(json.ses_df_atual.sorotipos_rtpcr);
          }
          if (json.ses_df_atual.regioes_saude && Object.keys(json.ses_df_atual.regioes_saude).length > 0) {
            setRegioesSaudeMap(json.ses_df_atual.regioes_saude);
          }
        }
        if (json.clima_a001?.primavera_mais_recente) {
          setClimaSon(json.clima_a001.primavera_mais_recente);
        }
        if (Array.isArray(json.alertas_por_ra) && json.alertas_por_ra.length > 0) {
          setAlertasRemotos(json.alertas_por_ra);
        }
      })
      .catch(() => {});

    fetch('/clima_diario_a001.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!mounted || !json || !json.por_ano) return;
        const normalized = {};
        Object.entries(json.por_ano).forEach(([yr, list]) => {
          if (!Array.isArray(list)) return;
          normalized[yr] = list.map((r) => {
            const ds = String(r.d || '');
            const mNum = Number(r.m || ds.slice(5, 7) || 1);
            return {
              d: ds,
              label: ds.length >= 10 ? `${ds.slice(8, 10)}/${ds.slice(5, 7)}` : ds,
              m: mNum,
              mes: MONTHS[mNum - 1] || '',
              tmin: r.tmin !== null && r.tmin !== undefined ? Number(r.tmin) : null,
              tmed: r.tmed !== null && r.tmed !== undefined ? Number(r.tmed) : null,
              tmax: r.tmax !== null && r.tmax !== undefined ? Number(r.tmax) : null,
              chuva: Number(r.chuva || 0),
              ur_min: r.ur_min !== null && r.ur_min !== undefined ? Number(r.ur_min) : null,
            };
          });
        });
        if (Object.keys(normalized).length > 0) {
          setDailyByYear(normalized);
        }
      })
      .catch(() => {});

    fetch('/ras_df.geojson')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!mounted || !json || !Array.isArray(json.features)) return;
        setGeoFeatures(json.features);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  // Lista consolidada das 35 RAs (mescla JSON remoto sobre base IBEU D1–D5)
  const rasData = useMemo(() => {
    const remoteByNorm = new Map();
    if (Array.isArray(alertasRemotos)) {
      alertasRemotos.forEach((item) => {
        remoteByNorm.set(normRA(item.ra), item);
      });
    }

    return BASE_RAS.map((base) => {
      const rem = remoteByNorm.get(normRA(base.ra));
      const regiao = rem?.regiao_saude || base.regiao;
      const ibeu = rem?.ibeu_2024_geral ?? base.ibeu;
      const d2 = rem?.ibeu_2024_d2_ambientais ?? base.d2;
      const incReg = rem?.incidencia_regiao_saude_2026_100k ?? regioesSaudeMap[regiao]?.incidencia_100k ?? 120.0;

      const calc = buildScoreBreakdown(climaSon, rtpcrMap, d2, ibeu, incReg);
      const escore = rem?.escore_alerta ?? base.escoreRef ?? calc.total;
      const rawNivel = rem?.nivel_alerta || getNivelLabel(escore);
      const nivel = String(rawNivel).toUpperCase().includes('ALTO')
        ? 'ALTO'
        : String(rawNivel).toUpperCase().includes('ATEN')
        ? 'ATENÇÃO'
        : 'VIGILÂNCIA';

      const weights = [0.082, 0.151, 0.222, 0.174, 0.094, 0.044, 0.024, 0.018, 0.022, 0.036, 0.061, 0.072];
      const serie12m = MONTHS.map((mes, idx) => ({
        mes,
        raInc: Math.round(incReg * weights[idx] * 5.1 * (0.93 + (((base.codigo * (idx + 3)) % 15) / 100)) * 10) / 10,
        dfAvg: DF_MONTHLY_AVG[idx],
      }));

      return {
        ...base,
        regiao,
        ibeu,
        d2,
        incReg,
        escore: Number(escore),
        nivel,
        ptsClima: calc.ptsClima,
        ptsSorotipo: calc.ptsSorotipo,
        ptsSocio: calc.ptsSocio,
        ptsEpi: calc.ptsEpi,
        serie12m,
      };
    }).sort((a, b) => b.escore - a.escore);
  }, [alertasRemotos, regioesSaudeMap, climaSon, rtpcrMap]);

  // Mapa rápido por nome normalizado para ligar polígonos do GeoJSON
  const raByNormMap = useMemo(() => {
    const m = new Map();
    rasData.forEach((r) => m.set(normRA(r.ra), r));
    return m;
  }, [rasData]);

  // KPIs globais do topo
  const globalKpis = useMemo(() => {
    const altos = rasData.filter((r) => r.nivel === 'ALTO');
    const atencao = rasData.filter((r) => r.nivel === 'ATENÇÃO');
    const vig = rasData.filter((r) => r.nivel === 'VIGILÂNCIA');
    const totalRt = Object.values(rtpcrMap).reduce((a, b) => a + Number(b || 0), 0) || 1;
    const denv3 = Number(rtpcrMap['DENV-3'] || 0);
    const pctDenv3 = ((denv3 / totalRt) * 100).toFixed(1).replace('.', ',');
    return {
      altoCount: altos.length,
      altoSub: altos.map((r) => `${r.ra} (${r.escore.toFixed(1).replace('.', ',')})`).join(' • ') || 'Nenhuma',
      atencaoCount: atencao.length,
      atencaoSub: vig.length > 0 ? `${vig.length} em Vigilância (< 50)` : 'Monitoramento intensificado',
      totalRt,
      denv3,
      pctDenv3,
    };
  }, [rasData, rtpcrMap]);

  // Tabela filtrada e ordenada (Aba 1)
  const filteredRAs = useMemo(() => {
    const q = normRA(searchRA);
    return rasData
      .filter((r) => {
        if (filterNivel !== 'TODOS' && r.nivel !== filterNivel) return false;
        if (q && !normRA(r.ra).includes(q) && !normRA(r.regiao).includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const va = a[sortCfg.key];
        const vb = b[sortCfg.key];
        if (typeof va === 'string') return sortCfg.dir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
        return sortCfg.dir === 'asc' ? va - vb : vb - va;
      });
  }, [rasData, searchRA, filterNivel, sortCfg]);

  const toggleSort = (key) => {
    setSortCfg((prev) => ({ key, dir: prev.key === key && prev.dir === 'desc' ? 'asc' : 'desc' }));
  };

  // Dados projetados do Mapa (Aba 2)
  const mapProjection = useMemo(() => {
    if (!geoFeatures || geoFeatures.length === 0) return null;
    const proj = computeGeoProjection(geoFeatures, 820, 470, 26);
    const paths = geoFeatures.map((feat, idx) => {
      const rawName = feat.properties?.ra_nome || feat.properties?.RA_NOME || feat.properties?.nome || '';
      const matched = raByNormMap.get(normRA(rawName)) || null;
      return {
        id: idx,
        d: proj.geomToPath(feat.geometry),
        rawName,
        ra: matched,
      };
    });
    return { paths, pxPerKm: proj.pxPerKm };
  }, [geoFeatures, raByNormMap]);

  // Anos e séries da Aba 3 (Clima A001) — variáveis 100% explícitas
  const availableClimateYears = useMemo(
    () => Object.keys(dailyByYear).map(Number).sort((a, b) => b - a),
    [dailyByYear]
  );

  const activeDailyRows = useMemo(() => {
    const allDays = dailyByYear[String(climateYear)] || FALLBACK_CLIMATE_DAILY['2026'] || [];
    if (climatePeriod === 'ano') return allDays;
    if (climatePeriod === 'primavera') return allDays.filter((r) => r.m >= 9 && r.m <= 11);
    if (climatePeriod === 'verao') return allDays.filter((r) => r.m === 12 || r.m === 1 || r.m === 2);
    if (climatePeriod === 'outono') return allDays.filter((r) => r.m >= 3 && r.m <= 5);
    if (climatePeriod === 'inverno') return allDays.filter((r) => r.m >= 6 && r.m <= 8);
    const mNum = Number(climatePeriod);
    if (!Number.isNaN(mNum)) return allDays.filter((r) => r.m === mNum);
    return allDays;
  }, [dailyByYear, climateYear, climatePeriod]);

  const activeMonthlyRows = useMemo(() => {
    const allDays = dailyByYear[String(climateYear)] || FALLBACK_CLIMATE_DAILY['2026'] || [];
    return buildMonthlyFromDaily(allDays);
  }, [dailyByYear, climateYear]);

  const climateChartRows = climateMode === 'diario' ? activeDailyRows : activeMonthlyRows;

  const climateKpis = useMemo(() => {
    const rows = climateChartRows;
    if (!rows.length) return { tmin: '0,0', tmax: '0,0', chuva: 0, urMin: 0 };
    const validMin = rows.filter((r) => r.tmin !== null && r.tmin !== undefined);
    const validMax = rows.filter((r) => r.tmax !== null && r.tmax !== undefined);
    const validUr = rows.filter((r) => r.ur_min !== null && r.ur_min !== undefined);
    const tmin = validMin.length ? (validMin.reduce((s, r) => s + Number(r.tmin), 0) / validMin.length).toFixed(1).replace('.', ',') : '—';
    const tmax = validMax.length ? (validMax.reduce((s, r) => s + Number(r.tmax), 0) / validMax.length).toFixed(1).replace('.', ',') : '—';
    const chuva = Math.round(rows.reduce((s, r) => s + Number(r.chuva || 0), 0));
    const urMin = validUr.length ? Math.round(validUr.reduce((s, r) => s + Number(r.ur_min), 0) / validUr.length) : 0;
    return { tmin, tmax, chuva, urMin };
  }, [climateChartRows]);

  const filteredClimateTable = useMemo(() => {
    const base = climateMode === 'diario' ? activeDailyRows : activeMonthlyRows;
    const q = climateSearch.trim().toLowerCase();
    if (!q || climateMode !== 'diario') return base;
    return base.filter((r) => String(r.d).includes(q) || String(r.label).includes(q) || String(r.mes).toLowerCase().includes(q));
  }, [climateMode, activeDailyRows, activeMonthlyRows, climateSearch]);

  // Dados da Aba 4 (Vigilância & Sorotipos)
  const { series: epiSeries, summary: forecastSummary } = useMemo(
    () => buildEpiCurve(epiYear, rtpcrMap, climaSon, showForecast, casosProvaveisDF),
    [epiYear, rtpcrMap, climaSon, showForecast, casosProvaveisDF]
  );

  const rtpcrRows = useMemo(() => {
    const total = Object.values(rtpcrMap).reduce((a, b) => a + Number(b || 0), 0) || 1;
    const colors = { 'DENV-3': '#dc2626', 'DENV-2': '#d97706', 'DENV-1': '#0284c7', 'DENV-4': '#059669' };
    return ['DENV-3', 'DENV-2', 'DENV-1', 'DENV-4']
      .filter((k) => Number(rtpcrMap[k] || 0) > 0 || k !== 'DENV-4')
      .map((soro) => ({
        soro,
        n: Number(rtpcrMap[soro] || 0),
        pct: ((Number(rtpcrMap[soro] || 0) / total) * 100).toFixed(1),
        color: colors[soro],
      }));
  }, [rtpcrMap]);

  const regioesRows = useMemo(() => {
    return Object.entries(regioesSaudeMap)
      .map(([regiao, vals]) => ({
        regiao,
        incidencia: Number(vals.incidencia_100k || 0),
        casos: Number(vals.casos_provaveis || 0),
      }))
      .sort((a, b) => b.incidencia - a.incidencia);
  }, [regioesSaudeMap]);

  const tabs = [
    { id: 'alerta', label: 'Alerta & Vulnerabilidade', icon: ShieldAlert },
    { id: 'mapa', label: 'Mapa (DF)', icon: MapIcon },
    { id: 'clima', label: 'Clima A001', icon: CloudRain },
    { id: 'vigilancia', label: 'Vigilância & Sorotipos', icon: Activity },
  ];

  // ==========================================================================
  // RENDER
  // ==========================================================================
  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans flex flex-col">
      {/* Cabeçalho Institucional */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-teal-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                SAU-Dengue DF — Sistema de Alerta Socioambiental da Dengue no Distrito Federal
              </h1>
              <p className="text-[11px] text-slate-500">UnB/PPGGEA • IBEU-DF 2024 • INMET A001 • SES-DF</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-full">
              <CloudRain className="w-3.5 h-3.5 text-sky-600" />
              Clima A001: atualizado em {atualizadoEm}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full">
              <Activity className="w-3.5 h-3.5 text-emerald-700" />
              Vigilância: {vigilanciaSE} • Rotina Semanal
            </span>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 border-t border-slate-100">
          <nav className="flex items-center gap-1 overflow-x-auto py-1.5">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap transition-colors ${
                    active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-teal-300' : 'text-slate-400'}`} />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 flex-1 space-y-5">
        {/* 4 KPIs Globais */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">RAs em Alerta Alto</span>
              <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">≥ 70</span>
            </div>
            <p className="text-2xl font-bold text-red-600 mt-1">{globalKpis.altoCount}</p>
            <p className="text-[11px] text-slate-500 mt-0.5 truncate" title={globalKpis.altoSub}>{globalKpis.altoSub}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">RAs em Atenção</span>
              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">50–69,9</span>
            </div>
            <p className="text-2xl font-bold text-amber-600 mt-1">{globalKpis.atencaoCount}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{globalKpis.atencaoSub}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Casos Prováveis DF 2026</span>
              <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">{vigilanciaSE}</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-1">{casosProvaveisDF.toLocaleString('pt-BR')}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Notificações SES-DF / InfoDengue</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Sorotipo Dominante</span>
              <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                {globalKpis.pctDenv3}% RT-PCR
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-1">DENV-3</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {globalKpis.denv3}/{globalKpis.totalRt} amostras positivas (LACEN-DF)
            </p>
          </div>
        </section>

        {/* ================================================================
            ABA 1: ALERTA & VULNERABILIDADE (FUSÃO LIMPA)
           ================================================================ */}
        {activeTab === 'alerta' && (
          <section className="space-y-4">
            {/* Scatter Compacto */}
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Condições Ambientais (D2 — IBEU-DF 2024) × Escore de Alerta
                  </h2>
                  <p className="text-[11px] text-slate-500">Clique em qualquer ponto para abrir os detalhes da RA.</p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-600" /> Alto (≥ 70)</span>
                  <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Atenção (50–69,9)</span>
                  <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Vigilância (&lt; 50)</span>
                </div>
              </div>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 18, left: 0, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      type="number"
                      dataKey="d2"
                      domain={[0, 1]}
                      tick={{ fontSize: 11, fill: '#475569' }}
                      label={{ value: 'D2 — Condições Ambientais (0 = pior, 1 = melhor)', position: 'insideBottom', offset: -10, fontSize: 11, fill: '#64748b' }}
                    />
                    <YAxis
                      type="number"
                      dataKey="escore"
                      domain={[40, 85]}
                      tick={{ fontSize: 11, fill: '#475569' }}
                      label={{ value: 'Escore (0–100)', angle: -90, position: 'insideLeft', fontSize: 11, fill: '#64748b' }}
                    />
                    <ZAxis type="number" dataKey="pop" range={[45, 220]} />
                    <ReferenceLine y={70} stroke="#dc2626" strokeDasharray="4 4" label={{ value: 'Alto (70)', position: 'insideTopRight', fill: '#dc2626', fontSize: 10 }} />
                    <ReferenceLine y={50} stroke="#d97706" strokeDasharray="4 4" label={{ value: 'Atenção (50)', position: 'insideBottomRight', fill: '#b45309', fontSize: 10 }} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div className="bg-white border border-slate-200 rounded-lg p-2.5 shadow-lg text-xs">
                            <p className="font-bold text-slate-900">{d.ra}</p>
                            <p className="text-slate-500 text-[11px] mb-1">Região {d.regiao}</p>
                            <p className="text-slate-700">Escore: <strong>{d.escore.toFixed(1)}</strong> ({d.nivel})</p>
                            <p className="text-slate-700">D2 Ambiental: <strong>{d.d2.toFixed(3)}</strong></p>
                            <p className="text-slate-700">IBEU Geral: <strong>{d.ibeu.toFixed(3)}</strong></p>
                          </div>
                        );
                      }}
                    />
                    <Scatter data={rasData} onClick={(pt) => pt && setModalRA(pt)} className="cursor-pointer">
                      {rasData.map((r) => (
                        <Cell key={r.codigo} fill={getNivelColor(r.nivel)} fillOpacity={0.85} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Tabela Unificada das 35 RAs */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchRA}
                      onChange={(e) => setSearchRA(e.target.value)}
                      placeholder="Buscar RA ou região..."
                      className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 w-52"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    {[
                      { id: 'TODOS', label: 'Todas' },
                      { id: 'ALTO', label: 'Alto' },
                      { id: 'ATENÇÃO', label: 'Atenção' },
                      { id: 'VIGILÂNCIA', label: 'Vigilância' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setFilterNivel(f.id)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-full border transition-colors ${
                          filterNivel === f.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
                <span className="text-xs text-slate-500 font-medium">{filteredRAs.length} de 35 RAs</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 select-none">
                      <th className="py-2.5 px-3 w-10 text-center">#</th>
                      <th className="py-2.5 px-3 cursor-pointer hover:text-slate-900" onClick={() => toggleSort('ra')}>
                        <span className="inline-flex items-center gap-1">RA <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                      </th>
                      <th className="py-2.5 px-2 text-center cursor-pointer hover:text-slate-900" onClick={() => toggleSort('nivel')}>Nível</th>
                      <th className="py-2.5 px-3 cursor-pointer hover:text-slate-900 min-w-[120px]" onClick={() => toggleSort('escore')}>
                        <span className="inline-flex items-center gap-1">Escore <ArrowUpDown className="w-3 h-3 opacity-50" /></span>
                      </th>
                      <th className="py-2.5 px-2 text-right cursor-pointer hover:text-slate-900" onClick={() => toggleSort('ibeu')}>IBEU Geral</th>
                      <th className="py-2.5 px-2 text-right cursor-pointer hover:text-slate-900" onClick={() => toggleSort('d1')}>D1</th>
                      <th className="py-2.5 px-2 text-right cursor-pointer hover:text-slate-900 bg-amber-50/70 text-amber-900" onClick={() => toggleSort('d2')}>D2</th>
                      <th className="py-2.5 px-2 text-right cursor-pointer hover:text-slate-900" onClick={() => toggleSort('d3')}>D3</th>
                      <th className="py-2.5 px-2 text-right cursor-pointer hover:text-slate-900" onClick={() => toggleSort('d4')}>D4</th>
                      <th className="py-2.5 px-2 text-right cursor-pointer hover:text-slate-900" onClick={() => toggleSort('d5')}>D5</th>
                      <th className="py-2.5 px-3 text-right cursor-pointer hover:text-slate-900" onClick={() => toggleSort('incReg')}>Inc. Reg. (/100k)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRAs.map((r, idx) => (
                      <tr
                        key={r.codigo}
                        onClick={() => setModalRA(r)}
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="py-2 px-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                        <td className="py-2 px-3">
                          <div className="font-semibold text-slate-900">{r.ra}</div>
                          <div className="text-[10px] text-slate-500">{r.regiao}</div>
                        </td>
                        <td className="py-2 px-2 text-center">
                          <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${getNivelBadgeClass(r.nivel)}`}>
                            {r.nivel}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 w-8">{r.escore.toFixed(1)}</span>
                            <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden min-w-[48px]">
                              <div
                                className="h-1.5 rounded-full"
                                style={{ width: `${Math.min(100, r.escore)}%`, backgroundColor: getNivelColor(r.nivel) }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-2 text-right font-semibold text-slate-700">{r.ibeu.toFixed(3)}</td>
                        <td className="py-2 px-2 text-right text-slate-600">{r.d1.toFixed(3)}</td>
                        <td className="py-2 px-2 text-right font-bold bg-amber-50/40" style={{ color: r.d2 < 0.25 ? '#dc2626' : r.d2 < 0.5 ? '#c2410c' : '#334155' }}>
                          {r.d2.toFixed(3)}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-600">{r.d3.toFixed(3)}</td>
                        <td className="py-2 px-2 text-right text-slate-600">{r.d4.toFixed(3)}</td>
                        <td className="py-2 px-2 text-right text-slate-600">{r.d5.toFixed(3)}</td>
                        <td className="py-2 px-3 text-right font-medium text-slate-700">{r.incReg.toFixed(1).replace('.', ',')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500">
                D1: Mobilidade Urbana • D2: Condições Ambientais (peso 65% no componente socioambiental) • D3: Condições Habitacionais • D4: Serviços Coletivos • D5: Infraestrutura Urbana
              </div>
            </div>
          </section>
        )}

        {/* ================================================================
            ABA 2: MAPA (DF) — MINIMALISTA E DIRETO
           ================================================================ */}
        {activeTab === 'mapa' && (
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Mapa do Distrito Federal</h2>
                <p className="text-xs text-slate-500">Clique em uma RA para abrir detalhes e série histórica</p>
              </div>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 self-start">
                <button
                  onClick={() => setMapMetric('alerta')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                    mapMetric === 'alerta' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Alerta
                </button>
                <button
                  onClick={() => setMapMetric('d2')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                    mapMetric === 'd2' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  D2 Ambiental
                </button>
              </div>
            </div>

            <div className="relative w-full max-w-4xl mx-auto">
              {/* Tooltip discreto no canto superior direito do mapa */}
              {hoveredMapInfo && (
                <div className="absolute top-2 right-2 z-10 pointer-events-none bg-white/95 border border-slate-200 rounded-lg px-3 py-2 shadow-md text-xs min-w-[180px]">
                  <p className="font-bold text-slate-900">{hoveredMapInfo.ra ? hoveredMapInfo.ra.ra : hoveredMapInfo.rawName || 'Sem dado'}</p>
                  {hoveredMapInfo.ra ? (
                    <div className="mt-1 space-y-0.5 text-[11px] text-slate-600">
                      <p>Região: <strong className="text-slate-800">{hoveredMapInfo.ra.regiao}</strong></p>
                      <p>Escore: <strong className="text-slate-800">{hoveredMapInfo.ra.escore.toFixed(1)}</strong> ({hoveredMapInfo.ra.nivel})</p>
                      <p>D2 Ambiental: <strong className="text-slate-800">{hoveredMapInfo.ra.d2.toFixed(3)}</strong></p>
                      <p>IBEU Geral: <strong className="text-slate-800">{hoveredMapInfo.ra.ibeu.toFixed(3)}</strong></p>
                      <p>Inc. Regional: <strong className="text-slate-800">{hoveredMapInfo.ra.incReg.toFixed(1)} /100k</strong></p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 mt-0.5">Sem dado associado</p>
                  )}
                </div>
              )}

              {mapProjection ? (
                <svg viewBox="0 0 820 470" className="w-full h-auto block">
                  {mapProjection.paths.map((feat) => {
                    const fill = feat.ra
                      ? mapMetric === 'alerta'
                        ? getNivelColor(feat.ra.nivel)
                        : getD2Color(feat.ra.d2)
                      : '#e2e8f0';
                    const isHover = hoveredMapInfo?.id === feat.id;
                    return (
                      <path
                        key={feat.id}
                        d={feat.d}
                        fill={fill}
                        fillRule="evenodd"
                        stroke={isHover ? '#0f172a' : '#ffffff'}
                        strokeWidth={isHover ? 2 : 1.1}
                        className="cursor-pointer transition-opacity"
                        style={{ opacity: isHover ? 1 : 0.9 }}
                        onMouseEnter={() => setHoveredMapInfo(feat)}
                        onMouseLeave={() => setHoveredMapInfo(null)}
                        onClick={() => feat.ra && setModalRA(feat.ra)}
                      />
                    );
                  })}

                  {/* Escala gráfica discreta (0 — 10 — 20 km) */}
                  <g transform="translate(24, 442)">
                    <line x1="0" y1="0" x2={mapProjection.pxPerKm * 20} y2="0" stroke="#475569" strokeWidth="1.5" />
                    <line x1="0" y1="-4" x2="0" y2="2" stroke="#475569" strokeWidth="1.5" />
                    <line x1={mapProjection.pxPerKm * 10} y1="-3" x2={mapProjection.pxPerKm * 10} y2="2" stroke="#475569" strokeWidth="1.5" />
                    <line x1={mapProjection.pxPerKm * 20} y1="-4" x2={mapProjection.pxPerKm * 20} y2="2" stroke="#475569" strokeWidth="1.5" />
                    <text x="0" y="-7" fontSize="9.5" fill="#475569">0</text>
                    <text x={mapProjection.pxPerKm * 10} y="-7" textAnchor="middle" fontSize="9.5" fill="#475569">10</text>
                    <text x={mapProjection.pxPerKm * 20} y="-7" textAnchor="end" fontSize="9.5" fill="#475569">20 km</text>
                  </g>
                </svg>
              ) : (
                <div className="py-2">
                  <p className="text-[11px] text-slate-400 text-center mb-2">
                    Visualização esquemática (pontos por coordenadas reais; /ras_df.geojson não detectado neste ambiente).
                  </p>
                  <svg viewBox="0 0 820 440" className="w-full h-auto block">
                    {rasData.map((r) => {
                      const x = 60 + ((r.lon - -48.28) / (-47.32 - -48.28)) * 700;
                      const y = 40 + ((-15.50 - r.lat) / (-15.50 - -16.05)) * 350;
                      const fill = mapMetric === 'alerta' ? getNivelColor(r.nivel) : getD2Color(r.d2);
                      const isHover = hoveredMapInfo?.ra?.codigo === r.codigo;
                      return (
                        <circle
                          key={r.codigo}
                          cx={x}
                          cy={y}
                          r={isHover ? 12 : 9}
                          fill={fill}
                          stroke={isHover ? '#0f172a' : '#ffffff'}
                          strokeWidth={isHover ? 2 : 1.2}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredMapInfo({ id: r.codigo, ra: r })}
                          onMouseLeave={() => setHoveredMapInfo(null)}
                          onClick={() => setModalRA(r)}
                        />
                      );
                    })}
                  </svg>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600">
              <div className="flex flex-wrap items-center gap-3">
                {mapMetric === 'alerta' ? (
                  <>
                    <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs bg-[#dc2626]" /> Alto (≥ 70)</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs bg-[#f59e0b]" /> Atenção (50–69,9)</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs bg-[#10b981]" /> Vigilância (&lt; 50)</span>
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs bg-[#dc2626]" /> &lt; 0,25</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs bg-[#f97316]" /> 0,25–0,49</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs bg-[#facc15]" /> 0,50–0,74</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs bg-[#10b981]" /> ≥ 0,75</span>
                  </>
                )}
                {mapProjection?.paths.some((p) => !p.ra) && (
                  <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs bg-[#e2e8f0]" /> Sem dado</span>
                )}
              </div>
              <span className="text-slate-400">Fonte: SEDUH/IPEDF (public/ras_df.geojson) • IBEU-DF 2024 • SES-DF</span>
            </div>
          </section>
        )}

        {/* ================================================================
            ABA 3: CLIMA A001 (DIÁRIO E MENSAL POR ANO)
           ================================================================ */}
        {activeTab === 'clima' && (
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Estação INMET A001 (Brasília) — {climateYear}</h2>
                <p className="text-xs text-slate-500">
                  Série {climateMode === 'diario' ? 'diária' : 'mensal'} com destaque para a Primavera (Set–Nov • lag ~22 semanas).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={climateYear}
                  onChange={(e) => setClimateYear(Number(e.target.value))}
                  className="px-2.5 py-1.5 text-xs font-bold bg-slate-900 text-white rounded-lg cursor-pointer"
                >
                  {availableClimateYears.map((yr) => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                  <button
                    onClick={() => setClimateMode('diario')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md ${climateMode === 'diario' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
                  >
                    Diário
                  </button>
                  <button
                    onClick={() => setClimateMode('mensal')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md ${climateMode === 'mensal' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
                  >
                    Mensal
                  </button>
                </div>
                {climateMode === 'diario' && (
                  <select
                    value={climatePeriod}
                    onChange={(e) => setClimatePeriod(e.target.value)}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700"
                  >
                    <option value="ano">Ano completo</option>
                    <option value="primavera">Primavera (SON)</option>
                    <option value="verao">Verão (DJF)</option>
                    <option value="outono">Outono (MAM)</option>
                    <option value="inverno">Inverno (JJA)</option>
                    {MONTHS.map((m, idx) => (
                      <option key={m} value={String(idx + 1)}>{m}/{climateYear}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <ClimateHojeCards climateKpis={climateKpis} />

            <div className="border border-slate-200 rounded-xl p-4">
              <h3 className="text-xs font-bold text-slate-800 mb-2">Temperaturas (Tmáx, Tméd, Tmín)</h3>
              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={climateChartRows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      interval={climateMode === 'diario' ? Math.max(1, Math.floor(climateChartRows.length / 12)) : 0}
                      tick={{ fontSize: 10, fill: '#475569' }}
                    />
                    <YAxis domain={[8, 38]} tick={{ fontSize: 11, fill: '#475569' }} unit="°C" />
                    <Tooltip contentStyle={{ borderRadius: '0.75rem', borderColor: '#cbd5e1', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    {climateMode === 'mensal' && (
                      <ReferenceArea x1="Set" x2="Nov" fill="#fef3c7" fillOpacity={0.6} label={{ value: 'Primavera', position: 'insideTop', fill: '#92400e', fontSize: 10 }} />
                    )}
                    {climateMode === 'diario' && climatePeriod === 'ano' && (
                      <ReferenceArea x1="01/09" x2="30/11" fill="#fef3c7" fillOpacity={0.5} label={{ value: 'Primavera (SON)', position: 'insideTop', fill: '#92400e', fontSize: 10 }} />
                    )}
                    <Line type="monotone" dataKey="tmax" name="Tmáx (°C)" stroke="#dc2626" strokeWidth={climateMode === 'diario' ? 1.4 : 2.2} dot={false} />
                    <Line type="monotone" dataKey="tmed" name="Tméd (°C)" stroke="#d97706" strokeWidth={climateMode === 'diario' ? 1.3 : 2} strokeDasharray="4 3" dot={false} />
                    <Line type="monotone" dataKey="tmin" name="Tmín (°C)" stroke="#0f766e" strokeWidth={climateMode === 'diario' ? 1.4 : 2.2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-4">
              <h3 className="text-xs font-bold text-slate-800 mb-2">Chuva (mm) e Umidade Relativa Mínima (%)</h3>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={climateChartRows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      interval={climateMode === 'diario' ? Math.max(1, Math.floor(climateChartRows.length / 12)) : 0}
                      tick={{ fontSize: 10, fill: '#475569' }}
                    />
                    <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#0284c7' }} />
                    <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                    <Tooltip contentStyle={{ borderRadius: '0.75rem', borderColor: '#cbd5e1', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar yAxisId="left" dataKey="chuva" name="Chuva (mm)" fill="#0284c7" radius={[2, 2, 0, 0]} barSize={climateMode === 'diario' ? 4 : 22} />
                    <Line yAxisId="right" type="monotone" dataKey="ur_min" name="UR Mínima (%)" stroke="#475569" strokeWidth={1.6} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">
                  Registros ({filteredClimateTable.length})
                </span>
                {climateMode === 'diario' && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={climateSearch}
                      onChange={(e) => setClimateSearch(e.target.value)}
                      placeholder="Buscar data (ex: 15/10 ou Set)"
                      className="pl-8 pr-3 py-1 text-xs bg-white border border-slate-200 rounded-lg w-48 focus:outline-none"
                    />
                  </div>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                    <tr>
                      <th className="py-2 px-4">{climateMode === 'diario' ? 'Data' : 'Mês'}</th>
                      <th className="py-2 px-3 text-right">Tmáx (°C)</th>
                      <th className="py-2 px-3 text-right">Tméd (°C)</th>
                      <th className="py-2 px-3 text-right">Tmín (°C)</th>
                      <th className="py-2 px-3 text-right">Chuva (mm)</th>
                      <th className="py-2 px-4 text-right">UR Mín (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredClimateTable.map((r) => (
                      <tr key={r.d} className="hover:bg-slate-50">
                        <td className="py-1.5 px-4 font-mono text-slate-700">{climateMode === 'diario' ? `${r.label}/${climateYear}` : r.mes}</td>
                        <td className="py-1.5 px-3 text-right text-red-600">{r.tmax !== null ? r.tmax.toFixed(1) : '—'}</td>
                        <td className="py-1.5 px-3 text-right text-amber-700">{r.tmed !== null ? r.tmed.toFixed(1) : '—'}</td>
                        <td className="py-1.5 px-3 text-right text-teal-700">{r.tmin !== null ? r.tmin.toFixed(1) : '—'}</td>
                        <td className="py-1.5 px-3 text-right text-sky-700">{Number(r.chuva || 0).toFixed(1)}</td>
                        <td className="py-1.5 px-4 text-right text-slate-600">{r.ur_min !== null ? `${r.ur_min}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ================================================================
            ABA 4: VIGILÂNCIA & SOROTIPOS
           ================================================================ */}
        {activeTab === 'vigilancia' && (
          <section className="space-y-4">
            <div className="space-y-4">
<VigilanciaRAFilter />
<div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Curva Semanal — {epiYear}
                    {epiYear === 2026 && showForecast ? ' + Previsão (+3 meses / 12 SE)' : ''}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {epiYear === 2026
                      ? 'Observado até SE 48/26 (azul) e projeção de SE 49/26 a SE 08/27 (âmbar tracejado, IC 80%).'
                      : `Casos prováveis semanais registrados no DF em ${epiYear}.`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {epiYear === 2026 && (
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showForecast}
                        onChange={(e) => setShowForecast(e.target.checked)}
                        className="rounded border-amber-400 text-amber-600"
                      />
                      Exibir Previsão (+3 meses / 12 SE)
                    </label>
                  )}
                  <div className="flex items-center gap-1">
                    {[2020, 2021, 2022, 2023, 2024, 2025, 2026].map((yr) => (
                      <button
                        key={yr}
                        onClick={() => setEpiYear(yr)}
                        className={`px-2.5 py-1 text-xs font-bold rounded-lg ${
                          epiYear === yr ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={epiSeries} margin={{ top: 18, right: 16, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" interval={epiYear === 2026 && showForecast ? 4 : 3} tick={{ fontSize: 10, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload;
                        return (
                          <div className="bg-white border border-slate-200 rounded-lg p-2.5 shadow-lg text-xs space-y-1">
                            <p className="font-bold text-slate-900">{label}</p>
                            {row.observado !== null && <p className="text-sky-700 font-semibold">Observado: {row.observado.toLocaleString('pt-BR')} casos</p>}
                            {row.tipo === 'previsao' && row.previsao !== null && (
                              <>
                                <p className="text-amber-700 font-semibold">Previsão: {row.previsao.toLocaleString('pt-BR')} casos</p>
                                <p className="text-slate-600">IC 80%: {row.ic_inf.toLocaleString('pt-BR')} – {row.ic_sup.toLocaleString('pt-BR')}</p>
                              </>
                            )}
                          </div>
                        );
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />

                    {epiYear === 2026 && showForecast && (
                      <>
                        <ReferenceArea x1="SE 48/26" x2="SE 08/27" fill="#fef3c7" fillOpacity={0.35} />
                        <ReferenceLine
                          x="SE 48/26"
                          stroke="#64748b"
                          strokeDasharray="4 4"
                          label={{ value: 'Último dado (SE 48/26)', position: 'top', fill: '#334155', fontSize: 10, fontWeight: 700 }}
                        />
                        <Area type="monotone" dataKey="ic_inf" stackId="ic" stroke="none" fill="transparent" legendType="none" isAnimationActive={false} />
                        <Area type="monotone" dataKey="ic_band" stackId="ic" name="Faixa IC 80%" stroke="none" fill="#fdba74" fillOpacity={0.35} isAnimationActive={false} />
                      </>
                    )}

                    <Area type="monotone" dataKey="observado" name="Casos Observados" stroke="#0284c7" strokeWidth={2.2} fill="#bae6fd" fillOpacity={0.45} dot={false} />

                    {epiYear === 2026 && showForecast && (
                      <Line type="monotone" dataKey="previsao" name="Previsão (Mediana)" stroke="#d97706" strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 2.5, fill: '#d97706' }} />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {epiYear === 2026 && showForecast && forecastSummary && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                  <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3.5">
                    <p className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-amber-600" />
                      Projeção 12 SE (Dez/26 – Fev/27)
                    </p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">{forecastSummary.totalProj.toLocaleString('pt-BR')}</p>
                    <p className="text-[11px] text-slate-600">
                      IC 80%: {forecastSummary.totalInf.toLocaleString('pt-BR')} – {forecastSummary.totalSup.toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                    <p className="text-xs font-semibold text-slate-800">Fatores Multiplicadores</p>
                    <p className="text-xs text-slate-600 mt-1">
                      Clima (SON + UR): <strong>{forecastSummary.climaFactor}×</strong>
                    </p>
                    <p className="text-xs text-slate-600">
                      Sorotipo (DENV-3: {forecastSummary.propDenv3Pct}%): <strong>{forecastSummary.soroFactor}×</strong>
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                    <p className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-teal-700" />
                      Metodologia
                    </p>
                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                      Modelo pré-epidêmico combinando anomalia de Tmín da Primavera (lag 22 sem), UR mínima, DENV-3 e curva sazonal histórica do DF.
                    </p>
                  </div>
                </div>
              )}
            </div>
</div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Microscope className="w-4 h-4 text-red-600" />
                    Sorotipos RT-PCR 2026 (LACEN-DF)
                  </h3>
                  <span className="text-xs font-bold bg-slate-100 px-2.5 py-0.5 rounded-full">{globalKpis.totalRt} amostras</span>
                </div>
                <div className="space-y-3">
                  {rtpcrRows.map((item) => (
                    <div key={item.soro}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-bold text-slate-800">{item.soro}</span>
                        <span className="text-slate-600 font-medium">{item.n} • {item.pct.replace('.', ',')}%</span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-2.5 rounded-full" style={{ width: `${item.pct}%`, backgroundColor: item.color }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  7 Regiões de Saúde — Incidência /100k (2026)
                </h3>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={regioesRows} layout="vertical" margin={{ top: 0, right: 18, left: 10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis dataKey="regiao" type="category" width={82} tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} />
                      <Tooltip contentStyle={{ borderRadius: '0.75rem', borderColor: '#cbd5e1', fontSize: '12px' }} />
                      <Bar dataKey="incidencia" name="Incidência /100k" radius={[0, 4, 4, 0]} barSize={16}>
                        {regioesRows.map((entry) => (
                          <Cell
                            key={entry.regiao}
                            fill={entry.incidencia >= 160 ? '#dc2626' : entry.incidencia >= 120 ? '#d97706' : '#059669'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <RAModal ra={modalRA} onClose={() => setModalRA(null)} />
    </div>
  );
}