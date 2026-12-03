import os

import geoip2.database

GEOIP_DB_PATH = os.getenv("GEOIP_DB_PATH", "/app/geoip/GeoLite2-City.mmdb")

# Сопоставление ISO 3166-2:RU (из MaxMind) -> код субъекта РФ в БД
ISO_TO_REGION_CODE: dict[str, str] = {
    "MOW": "77", "SPE": "78", "MOS": "50", "LEN": "47", "KDA": "23",
    "SVE": "66", "TA": "16", "BA": "02", "NVS": "54", "ROS": "61",
    "SAM": "63", "NIZ": "52", "CHE": "74", "KYA": "24", "PER": "59",
    "VOR": "36", "VGG": "34", "AD": "01", "AL": "04", "ALT": "22",
    "AMU": "28", "ARK": "29", "AST": "30", "BEL": "31", "BRY": "32",
    "BU": "03", "VLA": "33", "VLG": "35", "DA": "05", "YEV": "79",
    "ZAB": "75", "IVA": "37", "IN": "06", "IRK": "38", "KB": "07",
    "KGD": "39", "KL": "08", "KLU": "40", "KAM": "41", "KC": "09",
    "KR": "10", "KEM": "42", "KIR": "43", "KO": "11", "KOS": "44",
    "KGN": "45", "KRS": "46", "LIP": "48", "MAG": "49", "ME": "12",
    "MO": "13", "MUR": "51", "NEN": "83", "NGR": "53", "OMS": "55",
    "ORE": "56", "ORL": "57", "PNZ": "58", "PRI": "25", "PSK": "60",
    "RYA": "62", "SAR": "64", "SA": "14", "SAK": "65", "SE": "15",
    "SMO": "67", "STA": "26", "TAM": "68", "TVE": "69", "TOM": "70",
    "TUL": "71", "TY": "17", "TYU": "72", "UD": "18", "ULY": "73",
    "KHA": "27", "KK": "19", "KHM": "86", "CHU": "87", "CE": "20",
    "CU": "21", "YAN": "89", "YAR": "76",
    # Новые регионы и Крым/Севастополь (в MaxMind часто идут с кодами UA или RU)
    "43": "91", "40": "92", "14": "93", "09": "94", "23": "98", "65": "95",
}


def detect_region_code_by_ip(ip: str | None) -> str:
    """Возвращает код субъекта РФ (например, '77') по IP. По умолчанию '77' (Москва)."""
    if not ip or not os.path.exists(GEOIP_DB_PATH):
        return "77"

    try:
        with geoip2.database.Reader(GEOIP_DB_PATH) as reader:
            response = reader.city(ip)
            iso_code = response.subdivisions.most_specific.iso_code
            if iso_code and iso_code in ISO_TO_REGION_CODE:
                return ISO_TO_REGION_CODE[iso_code]
    except Exception:
        # Локальные IP (127.0.0.1, 172.x.x.x) или неизвестные адреса
        pass

    return "77"
