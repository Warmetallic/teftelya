"""Rebuild the soundtrack's sample bank from the VCSL WAVs (Python 3, numpy, ffmpeg).
Pass a directory containing the named recordings, flat or in the original folder layout.
"""
import base64
import json
from pathlib import Path
import subprocess
import sys
import numpy as np

# VCSL labels middle C as C3. Keys here are sounding MIDI pitches (middle C = 60).
INSTRUMENTS = {
    'strings': [(50, 'Strumstick_Finger_Str1_Main_D2_vl2_rr1'),
                (57, 'Strumstick_Finger_Str2_Main_A2_vl2_rr1'),
                (64, 'Strumstick_Finger_Str3_Main_E3_vl2_rr1'),
                (69, 'Strumstick_Finger_Str3_Main_A3_vl2_rr1'),
                (74, 'Strumstick_Finger_Str3_Main_D4_vl2_rr1')],
    'harp': [(key, f'EWHarp_Normal_{note}_v2_RR1') for key, note in
             [(36, 'C1'), (44, 'G#1'), (52, 'E2'), (60, 'C3'), (68, 'G#3'), (76, 'E4')]],
    'pipe': [(key, f'TenRecorder_Sus_{note}_rr1_Main') for key, note in [(60, 'C3'), (68, 'G#3'), (74, 'D4')]],
    'bow': [(72, 'BowedPsaltery_C4_Main_LongBow_rr1'), (78, 'BowedPsaltery_F#4_Main_LongBow_rr1')],
    'drum': [(48, 'HDrumL_Hit_v2_rr1_Sum')],
    'rim': [(48, 'HDrumL_HitMuted_v2_rr1_Sum')],
}
# Length, high cut, target RMS in the first 300 ms. Preserve the actual player's onset.
SHAPES = {'strings': (2.1, 4550, .18), 'harp': (2.6, 4900, .20), 'pipe': (2.4, 4200, .23),
          'bow': (2.4, 2500, .18), 'drum': (.85, 2700, .15), 'rim': (.55, 3300, .13)}
RATE = 22050

def prepare(path, shape):
    length, cutoff, rms = shape
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-t', str(length + .25),
                                  '-ac', '1', '-af', f'highpass=f=35,lowpass=f={cutoff}:p=2',
                                  '-ar', str(RATE), '-f', 'f32le', '-'])
    x = np.frombuffer(raw, '<f4').copy()
    onset = np.flatnonzero(abs(x) > .012 * np.max(abs(x)))[0]
    start = max(0, onset - int(.009 * RATE))
    x = x[start:start + round(length * RATE)]
    x *= min(.89 / np.max(abs(x)), rms / np.sqrt(np.mean(x[:int(.3 * RATE)] ** 2)))
    x[-1100:] *= np.linspace(1, 0, 1100)
    return base64.b64encode(np.rint(x * 32767).astype('<i2').tobytes()).decode('ascii')

if __name__ == '__main__':
    source = {p.stem: p for p in Path(sys.argv[1]).rglob('*.wav')}
    bank = {name: [[key, prepare(source[file], SHAPES[name])] for key, file in notes]
            for name, notes in INSTRUMENTS.items()}
    out = Path(__file__).resolve().parents[1] / 'assets/music/tavern-samples.js'
    out.write_text('// Mono PCM16 LE, 22050 Hz. See docs/music-samples.md.\nconst TAVERN_SAMPLES = '
                   + json.dumps(bank, separators=(',', ':')) + ';\n')
