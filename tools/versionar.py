"""Atualiza a versão (?v=...) dos arquivos CSS e JS referenciados nas páginas.

Navegadores guardam CSS e JS em cache. Depois de uma atualização, uma página
nova pode rodar com um script antigo e quebrar. Mudar o ?v= no endereço obriga
o navegador a buscar o arquivo de novo.

Uso (na pasta do projeto):
    python tools/versionar.py            # versão = data e hora atuais
    python tools/versionar.py 20261023   # versão informada
"""
import datetime, glob, os, re, sys

raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
versao = sys.argv[1] if len(sys.argv) > 1 else datetime.datetime.now().strftime('%Y%m%d%H%M')
padrao = re.compile(r'((?:href|src)="assets/(?:css|js)/[^"?]+\.(?:css|js))(?:\?v=[^"]*)?"')

for caminho in sorted(glob.glob(os.path.join(raiz, '*.html'))):
    with open(caminho, encoding='utf-8', newline='') as f:
        html = f.read()
    novo, n = padrao.subn(rf'\1?v={versao}"', html)
    if novo != html:
        with open(caminho, 'w', encoding='utf-8', newline='') as f:
            f.write(novo)
    print(f'{os.path.basename(caminho)}: {n} referência(s) -> v={versao}')
