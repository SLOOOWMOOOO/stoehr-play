"""python3 scripts/register.py /path/to/Ladesaeulenregister.csv"""
import csv
import json
import re
import sys
from collections import Counter, defaultdict

brands = ['Tesla', 'EnBW', 'IONITY', 'E.ON', 'Shell', 'Allego', 'EWE Go', 'Qwello', 'Wirelane', 'BP Europa']
sites = defaultdict(Counter)
with open(sys.argv[1], encoding='utf-8-sig') as source:
    rows = csv.reader(source, delimiter=';')
    for row in rows:
        if row[0].startswith('Letzte Aktualisierung'):
            date = row[0].split()[-1]
        if row[0] == 'Ladeeinrichtungs-ID':
            assert row[24] == 'Nennleistung Stecker1'
            break
    for row in rows:
        if row[3] != 'In Betrieb':
            continue
        lat, lon = (round(float(v.replace(',', '.')), 6) for v in row[15:17])
        if not (47 < lat < 56 and 5 < lon < 16):
            print("Skipped implausible coordinates", lat, lon)
            continue
        brand = next((b for b in brands if row[1].startswith(b+' ')), 'Weitere')
        key = (lat, lon, row[11].zfill(5), row[12].strip(), brand)
        for field in row[24::4][:int(row[5])]:
            powers = re.findall(r'\d+(?:\.\d+)?', field.replace(',', '.'))
            sites[key][max(map(float, powers), default=0)] += 1

assert sites
with open('stations.json', 'w') as out:
    json.dump(dict(date=date, sites=[[*key, sorted(counts.items(), reverse=True)]
              for key, counts in sites.items()]), out, ensure_ascii=False, separators=(',', ':'))
print(len(sites), sum(sum(c.values()) for c in sites.values()))
