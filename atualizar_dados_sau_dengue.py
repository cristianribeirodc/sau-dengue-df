"""
Pipeline Completo do SAU-Dengue DF (Sistema de Alerta Socioambiental da Dengue no DF)
Autor: Cristian Ribeiro da Costa (Dissertacao UnB/PPGGEA 2026 e Artigo Hygeia)

Modos de execucao:
- --modo clima    (rotina diaria): atualiza serie climatica A001 (INMET oficial + Open-Meteo reserva),
                  recalcula escores das 35 RAs e preserva os dados epidemiologicos mais recentes.
- --modo completo (rotina semanal - quintas): atualiza clima + InfoDengue + PDF SES-DF + alertas.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import unicodedata
from datetime import date, timedelta
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

import pandas as pd
import pdfplumber
import requests
from bs4 import BeautifulSoup

LAT_A001 = -15.78944444
LON_A001 = -47.92583332
ESTACAO_INMET = "A001"
IBGE_DF = "5300108"
URL_SES_DF = "https://www.saude.df.gov.br/informes-dengue-chikungunya-zika-febre-amarela"

ARQUIVO_IBEU = Path("ibeu_df_2024.json")
PASTA_PDFS = Path("boletins_ses_df")
ARQUIVO_SAIDA = Path("dados_sau_dengue_df.json")
ARQUIVO_CLIMA_DIARIO = Path("clima_diario_a001.json")

HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; SAU-Dengue-DF/3.0; pesquisa academica UnB)"
}


def normalizar_texto(texto: str) -> str:
    if not texto:
        return ""
    s = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("ascii")
    s = re.sub(r"[^A-Za-z0-9\s]", " ", s).upper()
    return re.sub(r"\s+", " ", s).strip()


def limpar_numero(val: Any) -> float | None:
    if val is None:
        return None
    if isinstance(val, (int, float)):
        return None if pd.isna(val) else float(val)
    s = str(val).strip().replace("%", "")
    if not s or s.lower() in ("null", "none", "nan", "-"):
        return None
    if "," in s and "." in s:
        s = s.replace(".", "").replace(",", ".")
    elif "," in s:
        s = s.replace(",", ".")
    elif re.match(r"^\d{1,3}\.\d{3}$", s):
        s = s.replace(".", "")
    try:
        return float(s)
    except ValueError:
        return None


def _primeiro_valido(*valores: float | None) -> float | None:
    for v in valores:
        if v is not None:
            return v
    return None


def _urls_inmet(endpoint: str, token: str | None) -> list[str]:
    base = "https://apitempo.inmet.gov.br"
    urls = []
    if token:
        urls.append(f"{base}/token/{endpoint}/{token}")
    urls.append(f"{base}/{endpoint}")
    return urls


def coletar_inmet_diaria_a001(
    data_inicio: str,
    data_fim: str,
    token: str | None = None,
) -> pd.DataFrame:
    endpoint = f"estacao/diaria/{data_inicio}/{data_fim}/{ESTACAO_INMET}"
    for url in _urls_inmet(endpoint, token):
        try:
            resp = requests.get(url, headers=HEADERS, timeout=30)
            if resp.status_code != 200:
                continue
            dados = resp.json()
            if not isinstance(dados, list) or not dados:
                continue

            linhas = []
            for item in dados:
                dt = item.get("DT_MEDICAO")
                if not dt:
                    continue
                linhas.append({
                    "time": pd.to_datetime(dt),
                    "temperature_2m_min": limpar_numero(item.get("TEMP_MIN")),
                    "temperature_2m_mean": limpar_numero(item.get("TEMP_MED")),
                    "temperature_2m_max": limpar_numero(item.get("TEMP_MAX")),
                    "precipitation_sum": limpar_numero(item.get("CHUVA")),
                    "relative_humidity_2m_min": limpar_numero(item.get("UMID_MIN")),
                    "relative_humidity_2m_mean": limpar_numero(item.get("UMID_MED")),
                    "origem": "INMET_A001",
                })
            if linhas:
                return pd.DataFrame(linhas)
        except Exception:
            continue
    return pd.DataFrame()


def coletar_inmet_horaria_recente_a001(
    dias: int = 5,
    token: str | None = None,
) -> pd.DataFrame:
    fim = date.today()
    inicio = fim - timedelta(days=dias)
    endpoint = f"estacao/{inicio.isoformat()}/{fim.isoformat()}/{ESTACAO_INMET}"
    for url in _urls_inmet(endpoint, token):
        try:
            resp = requests.get(url, headers=HEADERS, timeout=30)
            if resp.status_code != 200:
                continue
            dados = resp.json()
            if not isinstance(dados, list) or not dados:
                continue

            bruto = []
            for item in dados:
                dt = item.get("DT_MEDICAO")
                if not dt:
                    continue
                tins = limpar_numero(item.get("TEM_INS"))
                uins = limpar_numero(item.get("UMD_INS"))
                bruto.append({
                    "dt": dt,
                    "tmin": _primeiro_valido(limpar_numero(item.get("TEM_MIN")), tins),
                    "tins": tins,
                    "tmax": _primeiro_valido(limpar_numero(item.get("TEM_MAX")), tins),
                    "chuva": limpar_numero(item.get("CHUVA")),
                    "umin": _primeiro_valido(limpar_numero(item.get("UMD_MIN")), uins),
                    "uins": uins,
                })
            if not bruto:
                continue

            df_h = pd.DataFrame(bruto)
            agg = df_h.groupby("dt", as_index=False).agg(
                temperature_2m_min=("tmin", "min"),
                temperature_2m_mean=("tins", "mean"),
                temperature_2m_max=("tmax", "max"),
                precipitation_sum=("chuva", lambda s: s.sum(min_count=1)),
                relative_humidity_2m_min=("umin", "min"),
                relative_humidity_2m_mean=("uins", "mean"),
            )
            agg["time"] = pd.to_datetime(agg["dt"])
            agg["origem"] = "INMET_A001"
            return agg.drop(columns=["dt"])
        except Exception:
            continue
    return pd.DataFrame()


def coletar_previsao_inmet_df() -> dict[str, Any]:
    url = f"https://apiprevmet3.inmet.gov.br/previsao/{IBGE_DF}"
    try:
        resp = requests.get(url, headers=HEADERS, timeout=25)
        resp.raise_for_status()
        payload = resp.json()
        datas = payload.get(IBGE_DF, {})
        dias_fmt = []
        for dt_str, turnos in list(datas.items())[:3]:
            if not isinstance(turnos, dict):
                continue
            ref = turnos.get("manha") or turnos.get("tarde") or turnos.get("noite") or turnos
            if not isinstance(ref, dict):
                continue
            dias_fmt.append({
                "data": dt_str,
                "temp_min_c": limpar_numero(ref.get("temp_min")),
                "temp_max_c": limpar_numero(ref.get("temp_max")),
                "umidade_min_pct": limpar_numero(ref.get("umidade_min")),
                "umidade_max_pct": limpar_numero(ref.get("umidade_max")),
                "resumo": ref.get("resumo"),
            })
        return {"fonte": "INMET apiprevmet3 (5300108)", "dias": dias_fmt}
    except Exception:
        return {}


def coletar_open_meteo_base(data_inicio: str = "2007-01-01") -> pd.DataFrame:
    fim_archive = (date.today() - timedelta(days=2)).isoformat()
    variaveis = [
        "temperature_2m_min",
        "temperature_2m_mean",
        "temperature_2m_max",
        "precipitation_sum",
        "relative_humidity_2m_min",
        "relative_humidity_2m_mean",
    ]

    resp = requests.get(
        "https://archive-api.open-meteo.com/v1/archive",
        params={
            "latitude": LAT_A001,
            "longitude": LON_A001,
            "start_date": data_inicio,
            "end_date": fim_archive,
            "daily": variaveis,
            "timezone": "America/Sao_Paulo",
        },
        timeout=60,
    )
    resp.raise_for_status()
    df = pd.DataFrame(resp.json()["daily"])
    df["time"] = pd.to_datetime(df["time"])
    df["origem"] = "Open-Meteo"

    try:
        r_fc = requests.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": LAT_A001,
                "longitude": LON_A001,
                "past_days": 7,
                "forecast_days": 1,
                "daily": variaveis,
                "timezone": "America/Sao_Paulo",
            },
            timeout=30,
        )
        r_fc.raise_for_status()
        df_fc = pd.DataFrame(r_fc.json()["daily"])
        df_fc["time"] = pd.to_datetime(df_fc["time"])
        df_fc["origem"] = "Open-Meteo"
        df = pd.concat([df, df_fc], ignore_index=True)
        df = df.drop_duplicates(subset=["time"], keep="first").sort_values("time")
    except Exception:
        pass

    return df.reset_index(drop=True)


def mesclar_observacoes_inmet(df_base: pd.DataFrame, df_inmet: pd.DataFrame) -> tuple[pd.DataFrame, int]:
    if df_inmet.empty:
        return df_base, 0

    colunas_num = [
        "temperature_2m_min",
        "temperature_2m_mean",
        "temperature_2m_max",
        "precipitation_sum",
        "relative_humidity_2m_min",
        "relative_humidity_2m_mean",
    ]
    base = df_base.set_index("time").copy()
    inmet = df_inmet.drop_duplicates(subset=["time"], keep="last").set_index("time")

    dias_atualizados = 0
    for dt, row in inmet.iterrows():
        if all(pd.isna(row.get(c)) for c in colunas_num):
            continue
        if dt not in base.index:
            base.loc[dt] = {c: row.get(c) for c in colunas_num} | {"origem": "INMET_A001"}
            dias_atualizados += 1
        else:
            trocou = False
            for c in colunas_num:
                val = row.get(c)
                if pd.notna(val):
                    base.at[dt, c] = float(val)
                    trocou = True
            if trocou:
                base.at[dt, "origem"] = "INMET_A001"
                dias_atualizados += 1

    return base.reset_index().sort_values("time").reset_index(drop=True), dias_atualizados


def coletar_clima_hibrido(
    data_inicio: str = "2007-01-01",
    inmet_token: str | None = None,
) -> tuple[dict[str, Any], dict[str, Any]]:
    df = coletar_open_meteo_base(data_inicio=data_inicio)

    hoje = date.today()
    inicio_inmet = date(hoje.year - 1 if hoje.month == 1 else hoje.year, 1, 1).isoformat()
    df_inmet_diaria = coletar_inmet_diaria_a001(inicio_inmet, hoje.isoformat(), token=inmet_token)
    df, n_diaria = mesclar_observacoes_inmet(df, df_inmet_diaria)

    df_inmet_recente = coletar_inmet_horaria_recente_a001(dias=5, token=inmet_token)
    df, n_recente = mesclar_observacoes_inmet(df, df_inmet_recente)

    previsao_inmet = coletar_previsao_inmet_df()

    df["ano"] = df["time"].dt.year
    df["mes"] = df["time"].dt.month
    dias_inmet_total = int((df["origem"] == "INMET_A001").sum())

    if dias_inmet_total > 0:
        fonte_texto = (
            f"INMET A001 oficial ({dias_inmet_total} dias recentes) + "
            "Open-Meteo ERA5/Archive (base historica 2007+ nas coordenadas A001)"
        )
    else:
        fonte_texto = (
            "Open-Meteo ERA5/Archive + Forecast (coordenadas INMET A001: -15.7894, -47.9258; "
            "contingencia automatica por indisponibilidade/token da API INMET)"
        )

    son = df[df["mes"].isin([9, 10, 11])].groupby("ano").agg(
        tmin_media=("temperature_2m_min", "mean"),
        tmax_media=("temperature_2m_max", "mean"),
        ur_min_media=("relative_humidity_2m_min", "mean"),
        chuva_total=("precipitation_sum", "sum"),
    ).reset_index()

    base = son[(son["ano"] >= 2007) & (son["ano"] <= 2023)]
    ultimo_son = son.iloc[-1]

    anomalia_tmin_son = float(ultimo_son["tmin_media"] - base["tmin_media"].mean())
    anomalia_ur_son = float(ultimo_son["ur_min_media"] - base["ur_min_media"].mean())
    ultimos_28d = df.tail(28)

    por_ano: dict[str, list[dict[str, Any]]] = {}
    for ano, grupo in df.groupby("ano"):
        registros_ano = []
        for row in grupo.itertuples(index=False):
            registros_ano.append({
                "d": row.time.strftime("%Y-%m-%d"),
                "m": int(row.mes),
                "tmin": round(float(row.temperature_2m_min), 1) if pd.notna(row.temperature_2m_min) else None,
                "tmed": round(float(row.temperature_2m_mean), 1) if pd.notna(row.temperature_2m_mean) else None,
                "tmax": round(float(row.temperature_2m_max), 1) if pd.notna(row.temperature_2m_max) else None,
                "chuva": round(float(row.precipitation_sum), 1) if pd.notna(row.precipitation_sum) else 0.0,
                "ur_min": round(float(row.relative_humidity_2m_min), 1) if pd.notna(row.relative_humidity_2m_min) else None,
                "ur_med": round(float(row.relative_humidity_2m_mean), 1) if pd.notna(row.relative_humidity_2m_mean) else None,
                "src": "inmet" if row.origem == "INMET_A001" else "open-meteo",
            })
        por_ano[str(int(ano))] = registros_ano

    clima_diario_payload = {
        "fonte": fonte_texto,
        "atualizado_em": hoje.isoformat(),
        "periodo": f"{df['time'].min().date().isoformat()} a {df['time'].max().date().isoformat()}",
        "total_dias": int(len(df)),
        "dias_inmet_oficial": dias_inmet_total,
        "anos_disponiveis": sorted([int(a) for a in por_ano.keys()], reverse=True),
        "por_ano": por_ano,
    }

    clima_resumo = {
        "fonte": fonte_texto,
        "periodo": f"{df['time'].min().date().isoformat()} a {df['time'].max().date().isoformat()}",
        "arquivo_serie_diaria": ARQUIVO_CLIMA_DIARIO.name,
        "inmet_status": {
            "estacao": ESTACAO_INMET,
            "dias_diaria_integrados": n_diaria,
            "dias_horaria_integrados": n_recente,
            "dias_inmet_total": dias_inmet_total,
        },
        "previsao_inmet_df": previsao_inmet,
        "primavera_mais_recente": {
            "ano": int(ultimo_son["ano"]),
            "tmin_media_c": round(float(ultimo_son["tmin_media"]), 2),
            "tmax_media_c": round(float(ultimo_son["tmax_media"]), 2),
            "ur_min_media_pct": round(float(ultimo_son["ur_min_media"]), 2),
            "chuva_total_mm": round(float(ultimo_son["chuva_total"]), 1),
            "anomalia_tmin_c": round(anomalia_tmin_son, 2),
            "anomalia_ur_min_pp": round(anomalia_ur_son, 2),
        },
        "ultimos_28_dias": {
            "tmin_media_c": round(float(ultimos_28d["temperature_2m_min"].mean()), 2),
            "tmax_media_c": round(float(ultimos_28d["temperature_2m_max"].mean()), 2),
            "ur_media_pct": round(float(ultimos_28d["relative_humidity_2m_mean"].mean()), 2),
            "chuva_acumulada_mm": round(float(ultimos_28d["precipitation_sum"].sum()), 1),
        },
        "serie_primavera_son": son.round(2).to_dict(orient="records"),
    }

    return clima_resumo, clima_diario_payload


def coletar_infodengue_df(ano_inicio: int = 2010) -> list[dict[str, Any]]:
    ano_atual = date.today().year
    url = "https://info.dengue.mat.br/api/alertcity"
    params = {
        "geocode": IBGE_DF,
        "disease": "dengue",
        "format": "json",
        "ew_start": 1,
        "ew_end": 53,
        "ey_start": ano_inicio,
        "ey_end": ano_atual,
    }
    resp = requests.get(url, params=params, headers=HEADERS, timeout=60)
    resp.raise_for_status()
    registros = resp.json()
    registros.sort(key=lambda x: x.get("SE", 0))

    return [
        {
            "se": r.get("SE"),
            "casos_notificados": r.get("casos"),
            "casos_estimados": round(float(r.get("casos_est") or 0), 1),
            "incidencia_100k": round(float(r.get("p_inc100k") or 0), 2),
            "nivel_alerta_infodengue": r.get("nivel"),
            "receptividade_climatica": r.get("receptivo"),
            "rt": round(float(r.get("Rt") or 0), 2),
        }
        for r in registros
    ]


def _pontuar_link_ses_df(texto_e_url: str) -> tuple[int, int, int] | None:
    s = texto_e_url.lower()
    bloqueados = ("liraa", "lira", "contingencia", "nota_tecnica", "nota-tecnica", "manual", "guia")
    if any(b in s for b in bloqueados):
        return None
    if not any(k in s for k in ("informativo", "boletim", "se_", "se-", "se ", "semana")):
        return None

    anos = [int(a) for a in re.findall(r"(202[4-9]|203\d)", s)]
    ano = max(anos) if anos else 0
    m_se = re.search(r"(?:se|semana(?:\s+epidemiol[oó]gica)?)[\s_\-n°º]*(\d{1,2})\b", s)
    semana = int(m_se.group(1)) if m_se else 0

    if ano == 0 and semana == 0:
        return None

    prioridade = 2 if "informativo" in s else 1
    return (ano, semana, prioridade)


def localizar_ultimo_pdf_ses_df() -> str | None:
    resp = requests.get(URL_SES_DF, headers=HEADERS, timeout=45)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")

    candidatos: list[tuple[tuple[int, int, int], str]] = []
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if not ("pdf" in href.lower() or "/documents/" in href.lower()):
            continue
        score = _pontuar_link_ses_df(f"{a.get_text(' ', strip=True)} {href}")
        if score is not None:
            candidatos.append((score, urljoin(URL_SES_DF, href)))

    if not candidatos:
        return None

    candidatos.sort(key=lambda item: item[0], reverse=True)
    return candidatos[0][1]


def baixar_pdf(url_pdf: str, pasta: Path = PASTA_PDFS) -> Path:
    pasta.mkdir(parents=True, exist_ok=True)
    partes = [p for p in url_pdf.split("?")[0].rstrip("/").split("/") if p]
    nome_bruto = next((p for p in reversed(partes) if "pdf" in p.lower()), partes[-1])
    nome = re.sub(r"[^A-Za-z0-9._-]", "_", nome_bruto)
    if not nome.lower().endswith(".pdf"):
        nome += ".pdf"
    destino = pasta / nome
    resp = requests.get(url_pdf, headers=HEADERS, timeout=60)
    resp.raise_for_status()
    destino.write_bytes(resp.content)
    return destino


def extrair_dados_pdf_ses_df(caminho_pdf: Path) -> dict[str, Any]:
    texto_paginas = []
    tabelas_brutas = []

    with pdfplumber.open(caminho_pdf) as pdf:
        for pagina in pdf.pages:
            texto_paginas.append(pagina.extract_text() or "")
            for tb in pagina.extract_tables() or []:
                tabelas_brutas.append(tb)

    texto = "\n".join(texto_paginas)

    m_se = re.search(
        r"Semana\s*(?:Epidemiol[oó]gica)?\s*(\d{1,2})\s*(?:/|de)\s*(20\d{2})",
        texto,
        re.IGNORECASE,
    )
    semana_ep = int(m_se.group(1)) if m_se else None
    ano_ep = int(m_se.group(2)) if m_se else None

    totais_df: dict[str, int | None] = {
        "notificados": None,
        "provaveis": None,
        "confirmados": None,
        "sinais_alarme": None,
        "graves": None,
        "obitos": None,
    }
    m_tot = re.search(
        r"notificados\s+([\d.]+)\s+casos\s+suspeitos\s+de\s+dengue.*?([\d.]+)\s+foram\s+classificados\s+como\s+casos\s+prov[aá]veis.*?([\d.]+)\s+foram\s+confirmados",
        texto,
        re.IGNORECASE | re.DOTALL,
    )
    if m_tot:
        totais_df["notificados"] = int(limpar_numero(m_tot.group(1)) or 0)
        totais_df["provaveis"] = int(limpar_numero(m_tot.group(2)) or 0)
        totais_df["confirmados"] = int(limpar_numero(m_tot.group(3)) or 0)

    m_alarme = re.search(r"incluindo\s+([\d.]+)\s+com\s+sinais\s+de\s+alarme", texto, re.IGNORECASE)
    if m_alarme:
        totais_df["sinais_alarme"] = int(limpar_numero(m_alarme.group(1)) or 0)

    sorotipos = {}
    for s in (1, 2, 3, 4):
        padrao = rf"DENV[-\s]*{s}\s*\((?:n\s*=\s*)?(\d+)\)"
        m_s = re.search(padrao, texto, re.IGNORECASE)
        if m_s:
            sorotipos[f"DENV-{s}"] = int(m_s.group(1))

    mapa_regioes = {
        "REGIAO SUL": "SUL", "SUL": "SUL",
        "REGIAO LESTE": "LESTE", "LESTE": "LESTE",
        "REGIAO OESTE": "OESTE", "OESTE": "OESTE",
        "REGIAO NORTE": "NORTE", "NORTE": "NORTE",
        "REGIAO SUDOESTE": "SUDOESTE", "SUDOESTE": "SUDOESTE",
        "REGIAO CENTRO SUL": "CENTRO-SUL", "CENTRO SUL": "CENTRO-SUL",
        "REGIAO CENTRAL": "CENTRAL", "CENTRAL": "CENTRAL",
    }
    regioes_saude: dict[str, dict[str, float]] = {}

    for tb in tabelas_brutas:
        for linha in tb:
            if not linha or not linha[0]:
                continue
            chave = normalizar_texto(linha[0])
            if chave in mapa_regioes and len(linha) >= 3:
                reg_nome = mapa_regioes[chave]
                c_val = limpar_numero(linha[1])
                i_val = limpar_numero(linha[2])
                if c_val is not None and i_val is not None and reg_nome not in regioes_saude:
                    regioes_saude[reg_nome] = {
                        "casos_provaveis": c_val,
                        "incidencia_100k": i_val,
                    }

    return {
        "arquivo_pdf": str(caminho_pdf),
        "semana_epidemiologica": semana_ep,
        "ano": ano_ep,
        "totais_df": totais_df,
        "sorotipos_rtpcr": sorotipos,
        "regioes_saude": regioes_saude,
    }


def calcular_alerta_por_ra(
    ibeu_dados: dict[str, Any],
    clima: dict[str, Any],
    ses_df: dict[str, Any],
) -> list[dict[str, Any]]:
    son = clima["primavera_mais_recente"]

    pts_clima = 12.0
    if son["anomalia_tmin_c"] > 0:
        pts_clima += min(15.0, son["anomalia_tmin_c"] * 10.0)
    if son["anomalia_ur_min_pp"] < 0:
        pts_clima += min(8.0, abs(son["anomalia_ur_min_pp"]) * 1.5)

    soros = ses_df.get("sorotipos_rtpcr", {})
    total_soros = sum(soros.values())
    pts_sorotipo = 8.0
    if total_soros > 0:
        prop_denv3 = soros.get("DENV-3", 0) / total_soros
        if prop_denv3 >= 0.40:
            pts_sorotipo = 20.0
        elif prop_denv3 >= 0.15:
            pts_sorotipo = 14.0

    regioes_ses = ses_df.get("regioes_saude", {})

    resultados = []
    for item in ibeu_dados["ras"]:
        vuln_d2 = 1.0 - item["d2_ambientais"]
        vuln_geral = 1.0 - item["ibeu_geral"]
        pts_socio = (0.65 * vuln_d2 + 0.35 * vuln_geral) * 35.0

        reg_info = regioes_ses.get(item["regiao_saude"], {})
        inc_reg = float(reg_info.get("incidencia_100k", 0.0))
        pts_epidemio = min(10.0, (inc_reg / 300.0) * 10.0)

        escore = round(min(100.0, pts_clima + pts_sorotipo + pts_socio + pts_epidemio), 1)

        if escore >= 70:
            nivel = "ALTO"
        elif escore >= 50:
            nivel = "ATENCAO"
        else:
            nivel = "VIGILANCIA"

        resultados.append({
            "codigo": item["codigo"],
            "ra": item["ra"],
            "regiao_saude": item["regiao_saude"],
            "ibeu_2024_geral": item["ibeu_geral"],
            "ibeu_2024_d2_ambientais": item["d2_ambientais"],
            "incidencia_regiao_saude_2026_100k": inc_reg,
            "escore_alerta": escore,
            "nivel_alerta": nivel,
        })

    resultados.sort(key=lambda x: x["escore_alerta"], reverse=True)
    return resultados


def main() -> None:
    parser = argparse.ArgumentParser(description="Pipeline SAU-Dengue DF (Clima Diario INMET + Dengue Semanal)")
    parser.add_argument("--modo", choices=["clima", "completo"], default="completo")
    parser.add_argument("--pdf", type=str, default=None)
    parser.add_argument("--out-dir", type=str, default=".")
    parser.add_argument("--inmet-token", type=str, default=os.getenv("INMET_TOKEN") or None)
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    arquivo_saida = out_dir / ARQUIVO_SAIDA.name
    arquivo_clima_diario = out_dir / ARQUIVO_CLIMA_DIARIO.name

    dados_anteriores: dict[str, Any] = {}
    if arquivo_saida.exists():
        try:
            dados_anteriores = json.loads(arquivo_saida.read_text(encoding="utf-8"))
        except Exception:
            dados_anteriores = {}

    modo_efetivo = args.modo
    if modo_efetivo == "clima" and not dados_anteriores.get("ses_df_atual"):
        print("Aviso: JSON epidemiologico anterior nao encontrado; executando modo completo.")
        modo_efetivo = "completo"

    print(f"Modo de execucao: {modo_efetivo.upper()}")
    print("1/4 Carregando IBEU-DF 2024 (35 RAs)...")
    ibeu_dados = json.loads(ARQUIVO_IBEU.read_text(encoding="utf-8"))

    print("2/4 Atualizando serie climatica diaria (INMET A001 oficial + base Open-Meteo 2007+)...")
    clima, clima_diario = coletar_clima_hibrido(
        data_inicio="2007-01-01",
        inmet_token=args.inmet_token,
    )
    arquivo_clima_diario.write_text(
        json.dumps(clima_diario, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(
        f"   Clima salvo em: {arquivo_clima_diario.resolve()} | "
        f"{clima_diario['total_dias']} dias ({clima_diario['periodo']}) | "
        f"INMET oficial: {clima_diario['dias_inmet_oficial']} dias"
    )

    if modo_efetivo == "completo":
        print("3/4 Coletando serie semanal do InfoDengue (DF - 5300108)...")
        try:
            infodengue = coletar_infodengue_df(ano_inicio=2010)
        except Exception as erro:
            print(f"   Aviso: falha ao consultar InfoDengue ({erro}); mantendo serie anterior.")
            infodengue = dados_anteriores.get("infodengue_ultimas_52_se", [])

        print("4/4 Buscando e lendo Informativo Epidemiologico mais recente da SES-DF (2026+)...")
        ses_dados: dict[str, Any] = {}
        try:
            if args.pdf:
                caminho_pdf = Path(args.pdf)
                print(f"   Usando PDF local: {caminho_pdf}")
                ses_dados = extrair_dados_pdf_ses_df(caminho_pdf)
            else:
                url_pdf = localizar_ultimo_pdf_ses_df()
                if url_pdf:
                    print(f"   PDF localizado: {url_pdf}")
                    caminho_pdf = baixar_pdf(url_pdf)
                    ses_dados = extrair_dados_pdf_ses_df(caminho_pdf)
                else:
                    print("   Aviso: nenhum Informativo encontrado automaticamente.")
        except Exception as erro:
            print(f"   Aviso: falha na leitura da SES-DF ({erro}).")

        if not ses_dados.get("regioes_saude") and dados_anteriores.get("ses_df_atual"):
            print("   Mantendo dados da SES-DF da execucao anterior para nao zerar o painel.")
            ses_dados = dados_anteriores["ses_df_atual"]
    else:
        print("3/4 e 4/4 Preservando dados epidemiologicos semanais (InfoDengue e SES-DF)...")
        infodengue = dados_anteriores.get("infodengue_ultimas_52_se", [])
        ses_dados = dados_anteriores.get("ses_df_atual", {})

    if ses_dados:
        print(
            f"   SES-DF ativo: SE {ses_dados.get('semana_epidemiologica')}/{ses_dados.get('ano')} | "
            f"Provaveis DF: {ses_dados.get('totais_df', {}).get('provaveis')} | "
            f"Sorotipos: {ses_dados.get('sorotipos_rtpcr')} | "
            f"Regioes de Saude: {len(ses_dados.get('regioes_saude', {}))}"
        )

    alertas_ra = calcular_alerta_por_ra(ibeu_dados, clima, ses_dados)

    saida = {
        "atualizado_em": date.today().isoformat(),
        "atualizacao_clima_em": date.today().isoformat(),
        "atualizacao_dengue_em": (
            date.today().isoformat()
            if modo_efetivo == "completo"
            else dados_anteriores.get("atualizacao_dengue_em", dados_anteriores.get("atualizado_em"))
        ),
        "ibeu_versao": ibeu_dados["metadados"],
        "clima_a001": clima,
        "ses_df_atual": ses_dados,
        "infodengue_ultimas_52_se": infodengue[-52:] if infodengue else [],
        "alertas_por_ra": alertas_ra,
    }

    arquivo_saida.write_text(json.dumps(saida, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nConcluido ({modo_efetivo})! Arquivo principal salvo em: {arquivo_saida.resolve()}")
    print("Top 5 RAs em maior nivel de alerta:")
    for r in alertas_ra[:5]:
        print(
            f"  - {r['ra']} ({r['regiao_saude']}): escore {r['escore_alerta']} "
            f"[{r['nivel_alerta']}] | D2={r['ibeu_2024_d2_ambientais']} | "
            f"Inc. Regiao 2026={r['incidencia_regiao_saude_2026_100k']}"
        )


if __name__ == "__main__":
    main()