"""Synthesize the three short, harmonically compatible dance cues, without samples."""
import math
from pathlib import Path
import struct
import subprocess

RATE = 44100
out = Path(__file__).parent / 'src'


def note(t, hz, length, glide, volume):
    if not 0 <= t < length:
        return 0
    phase = 2 * math.pi * (hz * t + glide * t*t / (2 * length))
    return (math.sin(phase) + .14 * math.sin(phase * 2)) * min(1,t/.008) * (1-t/length)**1.6 * volume


def render(key, notes):
    pcm = bytearray()
    for i in range(int(RATE * .36)):
        value = sum(note(i / RATE - at, *args) for at, *args in notes)
        pcm.extend(struct.pack('<h', int(value * 26000)))
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','s16le','-ar',str(RATE),'-ac','1',
                    '-i','pipe:0','-b:a','96k', str(out / (key + '.mp3'))],input=pcm,check=True)


if __name__ == '__main__':
    render('twist', [(0,392,.14,-60,.39),(.14,330,.18,65,.43)])
    render('kick', [(0,196,.23,-115,.61),(.045,523,.085,-150,.26)])
    render('wave', [(0,659,.14,27,.32),(.109,784,.23,18,.33)])
