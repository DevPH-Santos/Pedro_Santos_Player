
import json
from pathlib import Path
import yt_dlp
from mutagen import File as ArquivoAudio


ARQUIVO_LINKS = Path("links.txt")
ARQUIVO_JSON = Path("musicas.json")
PASTA_SAIDA = Path("musicas")


def carregar_links():
    if not ARQUIVO_LINKS.exists():
        print(f"Erro: o arquivo '{ARQUIVO_LINKS}' não existe.")
        return []

    with ARQUIVO_LINKS.open("r", encoding="utf-8") as arquivo:
        return [
            linha.strip()
            for linha in arquivo
            if linha.strip() and not linha.strip().startswith("#")
        ]


def carregar_musicas_json():
    """Carrega o JSON ou cria uma lista vazia se ele não existir."""
    if not ARQUIVO_JSON.exists():
        return []

    try:
        with ARQUIVO_JSON.open("r", encoding="utf-8") as arquivo:
            dados = json.load(arquivo)

        if not isinstance(dados, list):
            raise ValueError("O conteúdo do JSON deve ser uma lista de músicas.")

        return dados

    except (json.JSONDecodeError, ValueError) as erro:
        print(f"Erro ao ler '{ARQUIVO_JSON}': {erro}")
        return None


def salvar_musicas_json(musicas):
    """Salva o catálogo de músicas no JSON, em ordem alfabética."""
    musicas_ordenadas = sorted(
        musicas,
        key=lambda musica: musica.get("name", "").casefold()
        if isinstance(musica, dict)
        else "",
    )

    with ARQUIVO_JSON.open("w", encoding="utf-8") as arquivo:
        json.dump(musicas_ordenadas, arquivo, ensure_ascii=False, indent=2)


def obter_metadados(caminho):
    """Obtém título e artista/álbum pelas tags do arquivo de áudio."""
    nome = caminho.stem
    album = "Desconhecido"

    try:
        audio = ArquivoAudio(caminho, easy=True)

        if audio is not None:
            titulo = audio.get("title", [nome])
            artista = audio.get("artist", [])
            nome_album = audio.get("album", [])

            if titulo and titulo[0].strip():
                nome = titulo[0].strip()

            # Prioriza o álbum; usa o artista como alternativa.
            if nome_album and nome_album[0].strip():
                album = nome_album[0].strip()
            elif artista and artista[0].strip():
                album = artista[0].strip()

    except Exception as erro:
        print(f"Aviso: não foi possível ler as tags de {caminho.name}: {erro}")

    return {
        "name": nome,
        "file": caminho.name,
        "album": album,
    }


def sincronizar_musicas():
    """
    Verifica todos os MP3 da pasta e cadastra no JSON
    os arquivos que ainda não estão registrados.
    """
    PASTA_SAIDA.mkdir(parents=True, exist_ok=True)

    musicas = carregar_musicas_json()

    if musicas is None:
        print("Sincronização cancelada para preservar o JSON existente.")
        return False

    # Identifica os arquivos já cadastrados.
    arquivos_cadastrados = {
        musica.get("file")
        for musica in musicas
        if isinstance(musica, dict) and musica.get("file")
    }

    adicionadas = 0

    for caminho in sorted(PASTA_SAIDA.iterdir()):
        if not caminho.is_file() or caminho.suffix.lower() != ".mp3":
            continue

        if caminho.name in arquivos_cadastrados:
            continue

        musica = obter_metadados(caminho)
        musicas.append(musica)
        arquivos_cadastrados.add(caminho.name)
        adicionadas += 1

        print(f"✓ Adicionada ao JSON: {caminho.name}")

    if adicionadas:
        print(f"\n✓ {adicionadas} música(s) adicionada(s) ao JSON.")
    else:
        print("✓ Todas as músicas já estão cadastradas no JSON.")

    # Salva sempre, para manter a ordem alfabética.
    salvar_musicas_json(musicas)

    return True


def baixar_audio(link):
    PASTA_SAIDA.mkdir(parents=True, exist_ok=True)

    opcoes = {
        "format": "bestaudio/best",
        "outtmpl": str(PASTA_SAIDA / "%(title)s.%(ext)s"),
        "noplaylist": True,
        "ignoreerrors": False,
        "postprocessors": [
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": "mp3",
                "preferredquality": "192",
            },
            {
                "key": "FFmpegMetadata",
                "add_metadata": True,
            },
        ],
    }

    try:
        with yt_dlp.YoutubeDL(opcoes) as ydl:
            ydl.download([link])

        print("✓ Download concluído.")

        # Atualiza o catálogo logo após o download.
        sincronizar_musicas()

    except Exception as erro:
        print(f"✗ Erro ao baixar a música: {erro}")


def main():
    PASTA_SAIDA.mkdir(parents=True, exist_ok=True)

    # Primeiro, corrige eventuais diferenças entre a pasta e o JSON.
    print("Verificando músicas existentes...\n")
    sincronizar_musicas()

    links = carregar_links()

    if not links:
        print("\nNenhum link encontrado em links.txt.")
        return

    print(f"\n{len(links)} link(s) encontrado(s).\n")

    for numero, link in enumerate(links, start=1):
        print(f"[{numero}/{len(links)}] Baixando:")
        print(link)

        baixar_audio(link)
        print()

    # Verificação final para garantir a sincronização.
    print("Verificação final do catálogo...")
    sincronizar_musicas()

    print("\nProcesso finalizado.")


if __name__ == "__main__":
    main()
