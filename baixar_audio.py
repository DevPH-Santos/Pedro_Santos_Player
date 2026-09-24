from pathlib import Path
import yt_dlp


ARQUIVO_LINKS = "links.txt"
PASTA_SAIDA = "musicas"


def carregar_links():
    arquivo = Path(ARQUIVO_LINKS)

    if not arquivo.exists():
        print(f"Erro: o arquivo '{ARQUIVO_LINKS}' não existe.")
        return []

    links = []

    with arquivo.open("r", encoding="utf-8") as f:
        for linha in f:
            link = linha.strip()

            if link and not link.startswith("#"):
                links.append(link)

    return links


def baixar_audio(link):
    Path(PASTA_SAIDA).mkdir(exist_ok=True)

    opcoes = {
        "format": "bestaudio/best",
        "outtmpl": f"{PASTA_SAIDA}/%(title)s.%(ext)s",

        "postprocessors": [
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": "mp3",
                "preferredquality": "192",
            }
        ],

        "noplaylist": True,
        "ignoreerrors": False,
    }

    try:
        with yt_dlp.YoutubeDL(opcoes) as ydl:
            ydl.download([link])

        print("✓ Concluído")

    except Exception as erro:
        print(f"✗ Erro: {erro}")


def main():
    links = carregar_links()

    if not links:
        print("Nenhum link encontrado.")
        return

    print(f"{len(links)} link(s) encontrado(s).\n")

    for numero, link in enumerate(links, start=1):
        print(f"[{numero}/{len(links)}] Baixando:")
        print(link)

        baixar_audio(link)
        print()

    print("Processo finalizado.")


if __name__ == "__main__":
    main()
    