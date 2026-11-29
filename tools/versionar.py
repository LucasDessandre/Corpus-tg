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
