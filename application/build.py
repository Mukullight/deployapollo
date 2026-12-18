"""Builds the CV and cover letter PDFs (A4) and the social card, with headless Chrome.

    python3 application/build.py

Both PDFs keep the layout and text of the AE Studio application, in the Apollo
palette (graphite, paper, mint; Inter Tight and IBM Plex Mono). Each is one
complete page of HTML, text and styles together:

    cv.html            -> docs/assets/Mukul_Namagiri_CV_Apollo.pdf
    cover_letter.html  -> docs/assets/Mukul_Namagiri_Cover_Letter_Apollo.pdf

The cover-letter PDF has its own text; the site's cover-letter page
(docs/about_me/me.md) is separate and is not read here.
"""
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'docs/assets'


def chrome(*args):
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['google-chrome', '--headless=new', '--disable-gpu', f'--user-data-dir={tmp}/profile',
                        '--virtual-time-budget=10000', *args], check=True, stderr=subprocess.DEVNULL)


def pages(pdf):
    info = subprocess.run(['pdfinfo', str(pdf)], capture_output=True, text=True).stdout
    return int(re.search(r'Pages:\s+(\d+)', info).group(1))


def print_pdf(src, name, max_pages):
    chrome('--no-pdf-header-footer', f'--print-to-pdf={OUT / name}', src.as_uri())
    n = pages(OUT / name)
    print(f'wrote {OUT / name} ({n} page{"s" if n > 1 else ""})')
    if n > max_pages:
        sys.exit(f'{name} runs to {n} pages; trim it to {max_pages}.')


def og_card():
    png = HERE / '.og.png'
    chrome('--hide-scrollbars', '--window-size=1200,627', f'--screenshot={png}', (HERE / 'og_card.html').as_uri())
    from PIL import Image
    Image.open(png).convert('RGB').save(OUT / 'og-image.jpg', quality=90)
    png.unlink()
    print('wrote', OUT / 'og-image.jpg')


if __name__ == '__main__':
    print_pdf(HERE / 'cv.html', 'Mukul_Namagiri_CV_Apollo.pdf', 2)
    print_pdf(HERE / 'cover_letter.html', 'Mukul_Namagiri_Cover_Letter_Apollo.pdf', 2)
    if '--no-og' not in sys.argv:
        og_card()
