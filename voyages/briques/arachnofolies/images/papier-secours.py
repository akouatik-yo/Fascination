# Papier de carnet de secours (ar-papier-origine.webp ; supprimé depuis l’arrivée de ar-papier.webp, ce script le refait si besoin) : bruit filtré dans le domaine de Fourier, donc raccordable ; crème, grain fin, fibres, très légères taches.
# Employé tant que l'image générée ar-papier.webp n'est pas là. Usage : python3 -I papier-secours.py
import os
import numpy as np
from PIL import Image
N = 512
def bruit(echelle, graine):
    w = np.random.default_rng(graine).standard_normal((N, N))
    F = np.fft.fft2(w); fx = np.fft.fftfreq(N)[:, None]; fy = np.fft.fftfreq(N)[None, :]
    F *= np.exp(-((np.sqrt(fx ** 2 + fy ** 2) + 1e-6) * echelle) ** 2)
    b = np.real(np.fft.ifft2(F)); return (b - b.mean()) / b.std()
grain = bruit(4, 1) * .55 + bruit(12, 2) * .3 + bruit(40, 3) * .25
taches = bruit(110, 4)
w = np.random.default_rng(6).standard_normal((N, N)); F = np.fft.fft2(w); fx = np.fft.fftfreq(N)[:, None]; fy = np.fft.fftfreq(N)[None, :]
F *= np.exp(-((fx * 70) ** 2 + (fy * 6) ** 2)); fib = np.real(np.fft.ifft2(F)); fib = (fib - fib.mean()) / fib.std()
L = 1 + .012 * grain + .02 * taches + .01 * fib
img = np.array([241, 231, 208], float)[None, None, :] * L[:, :, None]
img[..., 2] *= 1 - .012 * np.clip(taches, 0, 3)
Image.fromarray(np.clip(img, 0, 255).astype('uint8')).save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ar-papier-origine.webp'), 'WEBP', quality=92, method=6)
