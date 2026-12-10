"""
Genera los íconos y el splash de GestCampo.

Marca: una libreta blanca con tres renglones y un tilde verde, sobre el verde
de la app. Se dibuja a 4096 px y se reduce para que los bordes queden limpios.

Uso: python scripts/generar-iconos.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = RAIZ / "assets" / "images"

VERDE = (20, 83, 45, 255)        # #14532D
VERDE_TILDE = (22, 101, 52, 255)  # #166534
BLANCO = (255, 255, 255, 255)

# Coordenadas base sobre un lienzo de 1024.
TARJETA = (268, 224, 756, 800)
RADIO_TARJETA = 72
RENGLONES = [
    (332, 340, 692, 384),
    (332, 452, 692, 496),
    (332, 564, 584, 608),
]
RADIO_RENGLON = 22
TILDE_CENTRO = (712, 724)
TILDE_RADIO = 92
TILDE_TRAZO = [(662, 724), (698, 760), (766, 682)]
TILDE_GROSOR = 26

SUPER = 4096


def pintar_marca(escala: float) -> Image.Image:
    """Marca sobre fondo transparente, centrada y escalada."""
    lienzo = Image.new("RGBA", (SUPER, SUPER), (0, 0, 0, 0))
    dibujo = ImageDraw.Draw(lienzo)
    factor = SUPER / 1024

    def punto(x: float, y: float) -> tuple[float, float]:
        return (
            (x * escala + 1024 * (1 - escala) / 2) * factor,
            (y * escala + 1024 * (1 - escala) / 2) * factor,
        )

    def caja(c: tuple[int, int, int, int]) -> tuple[float, float, float, float]:
        x1, y1 = punto(c[0], c[1])
        x2, y2 = punto(c[2], c[3])
        return (x1, y1, x2, y2)

    def radio(valor: float) -> float:
        return valor * escala * factor

    dibujo.rounded_rectangle(
        caja(TARJETA), radius=radio(RADIO_TARJETA), fill=BLANCO
    )

    for renglon in RENGLONES:
        dibujo.rounded_rectangle(
            caja(renglon), radius=radio(RADIO_RENGLON), fill=VERDE
        )

    cx, cy = punto(*TILDE_CENTRO)
    r = radio(TILDE_RADIO)
    dibujo.ellipse((cx - r, cy - r, cx + r, cy + r), fill=VERDE_TILDE)

    trazo = [punto(*esquina) for esquina in TILDE_TRAZO]
    dibujo.line(
        trazo,
        fill=BLANCO,
        width=int(radio(TILDE_GROSOR)),
        joint="curve",
    )

    return lienzo


def con_fondo(marca: Image.Image, fondo: tuple[int, int, int, int], tamano: int) -> Image.Image:
    lienzo = Image.new("RGBA", (SUPER, SUPER), fondo)
    lienzo.alpha_composite(marca)
    return lienzo.resize((tamano, tamano), Image.LANCZOS)


def sin_fondo(marca: Image.Image, tamano: int) -> Image.Image:
    return marca.resize((tamano, tamano), Image.LANCZOS)


def main() -> None:
    # Ícono principal: marca al 78% para que ningún recorte la corte.
    marca = pintar_marca(0.78)

    con_fondo(marca, VERDE, 1024).save(DESTINO / "icon.png")
    con_fondo(marca, VERDE, 48).save(DESTINO / "favicon.png")

    # Capas del ícono adaptativo de Android.
    Image.new("RGBA", (1024, 1024), VERDE).save(
        DESTINO / "android-icon-background.png"
    )
    sin_fondo(marca, 1024).save(DESTINO / "android-icon-foreground.png")
    sin_fondo(pintar_marca(0.78), 432).save(
        DESTINO / "android-icon-monochrome.png"
    )

    # Splash: marca blanca sobre el verde que define app.json.
    sin_fondo(pintar_marca(0.86), 512).save(DESTINO / "splash-icon.png")


if __name__ == "__main__":
    main()
