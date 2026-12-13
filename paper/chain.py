# Draws Figure 2 (FANG's signal chain) as an SVG in the paper's palette.
INK, PAPER, YEL, SKY = '#0E1A40', '#FFFCF2', '#FFD23F', '#7FD3FF'


def box(x, y, w, h, lines, fill=PAPER, bold_first=True, size=11):
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="7" fill="{fill}" stroke="{INK}" stroke-width="1.6"/>']
    lh = size * 1.25
    y0 = y + h / 2 - (len(lines) - 1) * lh / 2 + size * .36
    for i, t in enumerate(lines):
        wt = 700 if (i == 0 and bold_first) else 400
        out.append(f'<text x="{x + w / 2}" y="{y0 + i * lh:.1f}" text-anchor="middle" font-size="{size}" font-weight="{wt}">{t}</text>')
    return ''.join(out)


def arrow(x1, y1, x2, y2, dash=False):
    d = ' stroke-dasharray="4 3"' if dash else ''
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{INK}" stroke-width="1.4" marker-end="url(#ah)"{d}/>'


def svg():
    p = [f'<svg viewBox="0 0 760 312" xmlns="http://www.w3.org/2000/svg" font-family="Atkinson Hyperlegible Next, sans-serif" fill="{INK}">',
         f'<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{INK}"/></marker></defs>']
    # column labels
    for x, t in ((70, 'Sample'), (235, 'Sensors'), (400, 'Analog'), (565, 'Firmware (ESP32-S3)'), (705, 'Output')):
        p.append(f'<text x="{x}" y="11" text-anchor="middle" font-size="10.5" font-weight="700" fill="#3B4668">{t}</text>')
    # sample
    p.append(box(10, 112, 120, 96, ['Settled water', 'on the fused-', 'silica window'], fill='#DDF2FF'))
    # sensors
    ys = [24, 80, 136, 192, 248]
    p.append(box(160, ys[0], 150, 44, ['Reference UV sensor', 'watches the LED']))
    p.append(box(160, ys[1], 150, 44, ['280 nm UV LED', '100 mA, chopped at 1 kHz'], fill='#EFE9FF'))
    p.append(box(160, ys[2], 150, 44, ['Photodiode', '350 nm filter']))
    p.append(box(160, ys[3], 150, 44, ['Photodiode', '380 nm filter']))
    p.append(box(160, ys[4], 150, 44, ['Two 316L pins', '6 mm apart']))
    # analog
    p.append(box(340, ys[1], 120, 44, ['Current sink', '+ 9 V boost']))
    p.append(box(340, ys[2], 120, 44, ['Transimpedance', 'amplifier, 100 M&#937;']))
    p.append(box(340, ys[3], 120, 44, ['Transimpedance', 'amplifier, 100 M&#937;']))
    p.append(box(340, ys[4], 120, 44, ['AD5933', 'impedance at 1 kHz']))
    # firmware
    p.append(f'<rect x="490" y="24" width="150" height="268" rx="9" fill="{PAPER}" stroke="{INK}" stroke-width="1.6"/>')
    steps = [('24-bit ADC', 'all channels'), ('Lock-in', '6 s reads'), ('Reference ratio', 'cancels LED ageing'),
             ('Two-colour', 'unmixing'), ('Guards', 'tilt, motion, window'), ('Decision', 'with retest state')]
    for i, (a, b) in enumerate(steps):
        y = 34 + i * 43
        p.append(f'<rect x="500" y="{y}" width="130" height="36" rx="5" fill="{YEL if a == "Two-colour" else "#FFFFFF"}" stroke="{INK}" stroke-width="1"/>')
        p.append(f'<text x="565" y="{y + 15}" text-anchor="middle" font-size="10.5" font-weight="700">{a}</text>')
        p.append(f'<text x="565" y="{y + 28}" text-anchor="middle" font-size="9.5">{b}</text>')
        if i: p.append(arrow(565, y - 7, 565, y - 1))
    # output
    p.append(f'<rect x="660" y="96" width="92" height="64" rx="7" fill="{PAPER}" stroke="{INK}" stroke-width="1.6"/>')
    p.append('<text x="706" y="114" text-anchor="middle" font-size="11" font-weight="700">One light</text>')
    for i, c in enumerate(('#2EC97F', '#FFD23F', '#FF4B3E', '#7B5CFF')):
        p.append(f'<circle cx="{678 + i * 19}" cy="138" r="6.5" fill="{c}" stroke="{INK}" stroke-width="1"/>')
    p.append(box(660, 182, 92, 64, ['Bluetooth', 'to a phone,', 'then the network'], size=10))
    # wiring: sample <-> sensors
    p.append(arrow(160, ys[1] + 22, 132, 140))                 # LED lights the sample
    p.append(arrow(130, 156, 158, ys[2] + 22))                  # glow to 350
    p.append(arrow(130, 172, 158, ys[3] + 22))                  # glow to 380
    p.append(f'<line x1="130" y1="196" x2="160" y2="{ys[4] + 22}" stroke="{INK}" stroke-width="1.4"/>')   # pins touch the water
    p.append(arrow(235, ys[1], 235, ys[0] + 46, dash=True))     # reference sees the LED
    # sensors -> analog
    p.append(arrow(340, ys[1] + 22, 312, ys[1] + 22))           # driver feeds LED
    for y in ys[2:]:
        p.append(arrow(310, y + 22, 338, y + 22))
    # analog/ref -> firmware
    p.append(arrow(310, ys[0] + 22, 498, 52))
    for y in ys[2:]:
        p.append(arrow(460, y + 22, 488, y + 22))
    p.append(arrow(488, ys[1] + 22, 462, ys[1] + 22))           # firmware chops the LED
    # firmware -> output
    p.append(arrow(640, 128, 658, 128))
    p.append(arrow(640, 214, 658, 214))
    p.append('</svg>')
    return ''.join(p)


if __name__ == '__main__':
    open('img/chain.svg', 'w').write(svg())
